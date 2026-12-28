import { ADR_FINANCIALS_CCY, COUNTRY_CCY, MKTCAP_RANGES } from "../constants.ts";
import { PACE_BURST, PACE_PER_SECOND } from "../../hooks/diceRoll.constants.ts";
import { RequestPacer } from "../diceRoll/pacer.ts";
import { f, compactAmount } from "../utils.ts";
import { listingCurrency, fallbackRate, convertStatements, currencySymbol } from "../currency.ts";
import type { FxRates } from "../currency.ts";
import { ETFS, type EtfUniverse } from "./etf.ts";
import { classifyLifecycle } from "../companyScorecard/lifecycle.ts";
import type {
  TickerData, ForecastSource, HistoricalPricePoint, RollFilters, ExchangeFilter,
  FMPProfile, FMPQuote, FMPBalanceSheet, FMPIncomeStatement,
  FMPEstimate, FMPDividend, FMPDividendHistory,
  FMPCashFlow, EpsGrowthPoint,
} from "../types.ts";

// ─── Ticker Search ────────────────────────────────────────────────────────────

export interface SearchResult {
  symbol: string;
  name: string;
  exchange: string;
  currency?: string;
}

export async function searchTickers(query: string): Promise<SearchResult[]> {
  try {
    fmpPacer.spend(1);
    const res = await fetch(`/api/search?query=${encodeURIComponent(query)}&limit=10`);
    if (!res.ok) return [];
    return (await res.json()) as SearchResult[];
  } catch {
    return [];
  }
}

// ─── Dice-roll stock pool (company-screener) ─────────────────────────────────

interface ScreenerRow {
  symbol: string;
  marketCap?: number;
  country?: string;
  isEtf?: boolean;
  isFund?: boolean;
}

// The screener returns at most 5,000 rows, largest companies first. Asking for
// one exchange at a time keeps every exchange under that cap; a single
// worldwide query silently drops thousands of smaller companies.
const US_SCREENS = ["exchange=NYSE", "exchange=NASDAQ", "exchange=AMEX"];
const EXCHANGE_SCREENS: Record<ExchangeFilter, string[]> = {
  NYSE:   ["exchange=NYSE", "exchange=AMEX"],
  NASDAQ: ["exchange=NASDAQ"],
  // Home-country only: London and Toronto also carry thousands of secondary
  // listings of foreign companies whose market caps are in other currencies.
  LSE:    ["exchange=LSE&country=GB"],
  TSX:    ["exchange=TSX&country=CA", "exchange=TSXV&country=CA"],
};

// Preferred shares (TRTN-PA, SHK-P.V) carry the whole company's earnings
// against a sliver of its market cap, so their payback is meaningless.
const PREFERRED_SHARE = /-P[A-Z]?(\.|$)/;

const _poolCache = new Map<string, string[]>();

/** Tickers in the index an ETF tracks, or in one sector of it. */
async function fetchIndexMembers({ index, sector }: EtfUniverse): Promise<Set<string>> {
  const rows = await fetchFMP<Array<{ symbol?: string; sector?: string }>>(index);
  const members = new Set<string>();
  for (const r of rows ?? []) {
    // The screener writes share classes with a dash (BRK-B)
    if (r.symbol && (!sector || r.sector === sector)) members.add(r.symbol.toUpperCase().replace(".", "-"));
  }
  if (members.size === 0) throw new Error("Unable to load this ETF's companies. Please try again.");
  return members;
}

export async function fetchFilteredPool(filters: RollFilters): Promise<string[]> {
  const { sector, exchange, marketCap, indexEtf } = filters;
  const universe = ETFS.find(e => e.ticker === indexEtf);
  if (indexEtf && !universe) throw new Error(`${indexEtf} isn't a supported ETF.`);
  const cacheKey = [sector, [...exchange].sort().join(","), [...marketCap].sort().join(","), indexEtf].join("|");
  const cached = _poolCache.get(cacheKey);
  if (cached) return cached;

  const params = ["isActivelyTrading=true", "isEtf=false", "isFund=false", "limit=5000"];
  if (sector) params.push(`sector=${encodeURIComponent(sector)}`);
  const tiers = marketCap.map(t => MKTCAP_RANGES[t]);
  if (tiers.length > 0) {
    // Widest range across the selected tiers; gaps are filtered out below
    const min = Math.min(...tiers.map(r => r.min));
    const max = Math.max(...tiers.map(r => r.max));
    if (min > 0) params.push(`marketCapMoreThan=${min}`);
    if (max < Infinity) params.push(`marketCapLowerThan=${max}`);
  }

  const screens = exchange.length > 0 ? exchange.flatMap(e => EXCHANGE_SCREENS[e]) : US_SCREENS;
  const [members, ...responses] = await Promise.all([
    universe ? fetchIndexMembers(universe) : null,
    ...screens.map(s => fetchFMP<ScreenerRow[]>(`company-screener?${params.join("&")}&${s}`)),
  ]);

  const symbols = new Set<string>();
  for (const r of responses.flatMap(rows => rows ?? [])) {
    if (!r.symbol || r.isEtf || r.isFund || PREFERRED_SHARE.test(r.symbol)) continue;
    // Handles non-contiguous multi-select like Micro + Large
    const cap = r.marketCap;
    if (tiers.length > 1 && cap != null && !tiers.some(t => cap >= t.min && cap < t.max)) continue;
    const symbol = r.symbol.toUpperCase();
    if (members && !members.has(symbol) && !(universe?.totalMarket && r.country === "US")) continue;
    symbols.add(symbol);
  }

  const pool = [...symbols];
  _poolCache.set(cacheKey, pool);
  return pool;
}

// ─── Low-level HTTP wrapper ───────────────────────────────────────────────────

// Thrown for HTTP 429 from any layer (nginx, Express proxy, FMP upstream).
// Carries `retryAfter` (seconds) when the server provides it — currently only
// the Express layer sets the header (`server/middleware.js`). Callers should
// branch on `instanceof RateLimitError` instead of substring-matching messages.
export class RateLimitError extends Error {
  retryAfter: number | null;
  constructor(retryAfter: number | null) {
    super("API rate limit reached. Try again later.");
    this.name = "RateLimitError";
    this.retryAfter = retryAfter;
  }
}

/** The provider answered, but has no usable data for this one stock. */
export class StockDataError extends Error {}

function parseRetryAfter(res: Response, body: string): number | null {
  const header = res.headers.get("Retry-After");
  if (header) {
    const n = Number(header);
    if (Number.isFinite(n) && n > 0) return Math.ceil(n);
  }
  try {
    const json = JSON.parse(body) as { retryAfter?: number };
    if (typeof json.retryAfter === "number" && json.retryAfter > 0) return Math.ceil(json.retryAfter);
  } catch { /* body wasn't JSON */ }
  return null;
}

/** Counts every market-data request so dice rolls can pace themselves. */
export const fmpPacer = new RequestPacer(PACE_BURST, PACE_PER_SECOND);

/** How to reach FMP: the site goes through its own proxy, the MCP server directly. */
type FmpTransport = (endpoint: string) => Promise<Response>;
let fmpTransport: FmpTransport = endpoint => fetch(`/api/fmp/${endpoint}`);
export function setFmpTransport(transport: FmpTransport): void { fmpTransport = transport; }

export async function fetchFMP<T = unknown>(endpoint: string): Promise<T> {
  fmpPacer.spend(1);
  const res = await fmpTransport(endpoint);
  if (!res.ok) {
    const body = await res.text().catch(() => "(no body)");
    if (res.status === 401) throw new Error("Invalid API key.");
    // Statements for most exchanges outside the US, UK and Canada need a higher FMP plan
    if (res.status === 402) throw new Error("Market data for this stock isn't available here. US, London and Toronto listings are covered.");
    if (res.status === 429) throw new RateLimitError(parseRetryAfter(res, body));
    if (res.status === 404) { console.warn(`[fetchFMP] 404 /${endpoint}`); }
    else { console.error(`[fetchFMP] FAIL ${res.status} /${endpoint}`, body); }
    const ErrorType = [402, 403, 404].includes(res.status) ? StockDataError : Error;
    throw new ErrorType(`Unable to fetch market data (HTTP ${res.status}: ${endpoint.split("?")[0]}). Please try again.`);
  }
  return res.json() as T;
}

// ─── Net income sanity check ──────────────────────────────────────────────────
// FMP occasionally returns a corrupted netIncome (e.g. $222,800 instead of
// $222.8M) while the eps/epsDiluted fields on the same row are correct.
// When the two diverge by more than 50%, trust epsDiluted × diluted shares.
export function sanitizedNetIncome(y: FMPIncomeStatement, fallbackShares: number): number {
  const ni = y.netIncome ?? 0;
  const sh = y.weightedAverageShsOutDil || y.weightedAverageShsOut || fallbackShares;
  const reportedEps = y.epsDiluted ?? y.eps;
  if (reportedEps != null && sh > 0) {
    const derivedEps = sh > 0 ? ni / sh : 0;
    const expectedNi = reportedEps * sh;
    // If both are near-zero, no divergence to detect
    if (Math.abs(derivedEps) < 0.001 && Math.abs(reportedEps) < 0.001) return ni;
    // Check for >50% divergence between derived EPS and reported EPS
    const ref = Math.max(Math.abs(derivedEps), Math.abs(reportedEps));
    if (ref > 0 && Math.abs(derivedEps - reportedEps) / ref > 0.5) {
      if (import.meta.env.DEV) {
        console.warn(`[TUP SANITY] netIncome=${ni} → EPS=${derivedEps.toFixed(4)}, but epsDiluted=${reportedEps} → using ${expectedNi.toFixed(0)}`);
      }
      return expectedNi;
    }
  }
  return ni;
}

/**
 * Current share count, from market cap ÷ price. FMP's own count is last year's
 * average, which is off for companies that issue or buy back many shares, and
 * can be for the wrong share class or ADR ratio. It is only the fallback.
 */
export function deriveShares(mktCap: number, price: number, fmpSharesOut: number): number {
  return mktCap > 0 && price > 0 ? mktCap / price : fmpSharesOut;
}

// ─── Forward dividend yield resolver ──────────────────────────────────────────
// Exported (and pure) so it can be unit-tested directly rather than through a
// re-implemented copy. Resolves an annualised forward yield via a 3-tier
// waterfall, most-authoritative first:
//   1. /dividends history — regular payments only, annualised. A company that
//      has stopped paying gets 0, whatever the other tiers say.
//   2. quote.dividendYield — only present on some FMP API shapes.
//   3. profile.lastDividend — FMP stable's trailing annual dividend per share.
// When the profile reports a dividend but none of the tiers can produce a yield
// (e.g. the /dividends feed failed and there's no live price), the result is
// flagged `unavailable` so callers can surface that rather than a silent 0%.

export interface DividendResolution {
  /** Annualised forward yield as a percentage (e.g. 1.34), or 0 if none/unresolved. */
  dividendYield: number;
  divNote: string;
  /** True when a dividend is known to exist but no yield could be computed. */
  unavailable: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const DIV_FREQ_MAP: Record<string, number> = {
  quarterly: 4, "semi-annual": 2, semiannual: 2, "bi-annual": 2, biannual: 2,
  monthly: 12, annual: 1, yearly: 1,
};

/** Infer payout frequency from the spacing of recent dividend records. */
function inferDivFreq(records: FMPDividend[]): number {
  if (records.length < 2) return 4;
  const dates = records.slice(0, 4).map(d => new Date(d.date ?? "").getTime()).sort((a, b) => b - a);
  const gaps: number[] = [];
  for (let i = 0; i < dates.length - 1; i++) gaps.push((dates[i] - dates[i + 1]) / (1000 * 60 * 60 * 24));
  const avgGap = gaps.reduce((s, g) => s + g, 0) / gaps.length;
  if (avgGap < 45)  return 12;
  if (avgGap < 110) return 4;
  if (avgGap < 200) return 2;
  return 1;
}

const dividendAmount = (d: FMPDividend) => d.adjDividend || d.dividend || 0;

const isSpecial = (d: FMPDividend) => /special/i.test(d.frequency ?? "");
const labelledFreq = (d: FMPDividend) => DIV_FREQ_MAP[(d.frequency || "").toLowerCase().replace(/[^a-z-]/g, "")];

/** Days from one date to a later one; NaN if either is unknown. */
const daysBetween = (from: string | undefined, to: string | undefined) =>
  (new Date(to ?? "").getTime() - new Date(from ?? "").getTime()) / DAY_MS;

/** Payments a year: as labelled, else judged from the gaps. A lone payment counts as yearly. */
const paymentsPerYear = (payments: FMPDividend[]) =>
  labelledFreq(payments[0]) || (payments.length > 1 ? inferDivFreq(payments) : 1);

/**
 * Drops payments worth over 3× as much a year as the two before them, which may
 * be specials nobody labelled. A real raise is repeated, so a similar newer payment keeps it.
 */
function dropOneOffs(payments: FMPDividend[]): FMPDividend[] {
  // Half-yearly payments alternate in size, so there one earlier payment proves nothing
  const needed = paymentsPerYear(payments) === 2 ? 2 : 1;
  return payments.filter((p, i) => {
    const earlier = payments.slice(i + 1, i + 3);
    if (earlier.length < needed) return true;
    const others = i > 0 ? [payments[i - 1], ...earlier] : earlier;
    // By the year, so paying less often isn't mistaken for a one-off
    const yearly = (d: FMPDividend) => dividendAmount(d) * (labelledFreq(d) ?? labelledFreq(p) ?? 1);
    return yearly(p) <= 3 * Math.max(...others.map(yearly));
  });
}

/** A year of dividends at the current rate, from regular payments, newest first. */
function annualDividend([latest, previous]: FMPDividend[], freq: number): number {
  // Half-yearly payments are often uneven, a small interim then a larger final
  const isOtherHalf = freq === 2 && previous != null
    && (labelledFreq(previous) ?? 2) === 2
    && !(daysBetween(previous.date, latest.date) > 300);
  return isOtherHalf ? dividendAmount(latest) + dividendAmount(previous) : dividendAmount(latest) * freq;
}

/** Normalise a raw yield value: reject junk (<=0 or >25%), scale fractions to %. */
function normDivYield(raw: number | null | undefined): number {
  if (!raw || raw <= 0 || raw > 25) return 0;
  return raw < 1 ? raw * 100 : raw;
}

export function resolveDividendYield(args: {
  divHistory: FMPDividend[] | FMPDividendHistory | null | undefined;
  quote: Pick<FMPQuote, "dividendYield">;
  profile: Pick<FMPProfile, "lastDividend" | "lastDiv">;
  livePrice: number;
  epsScale: number;
  fxRate: number;
  now?: Date;
  log?: (msg: string) => void;
}): DividendResolution {
  const { divHistory, quote, profile, livePrice, epsScale, fxRate } = args;
  const log = args.log ?? (() => {});

  let dividendYield = 0;
  let divNote       = "";

  // Tier 1: /dividends endpoint — authoritative (explicit amount + frequency).
  const divRecs: FMPDividend[] = Array.isArray(divHistory)
    ? divHistory
    : (divHistory?.historical ?? []);
  const paid    = divRecs.filter(d => dividendAmount(d) > 0);
  const regular = paid.filter(d => !isSpecial(d));
  if (regular.length > 0) {
    const current = dropOneOffs(regular);
    const freq    = paymentsPerYear(current);
    // Overdue by more than half a period plus a month; never true for unknown dates
    const isOverdue = (last: string | undefined, by: string | undefined) => daysBetween(last, by) > (365 / freq) * 1.5 + 30;
    // A one-off paid long after the last regular payment doesn't restart the dividend
    if (isOverdue(regular[0].date, (args.now ?? new Date()).toISOString()) || isOverdue(current[0].date, regular[0].date)) {
      // The fallbacks below may still report the old rate, so stop here
      log(`  … No regular dividend since ${current[0].date} — treating it as stopped`);
      return { dividendYield: 0, divNote: `No regular dividend since ${current[0].date}`, unavailable: false };
    }
    // One payment alone may be a one-off
    if (regular.length > 1 && livePrice > 0) {
      const annual  = annualDividend(current, freq);
      dividendYield = (annual / livePrice) * 100;
      divNote       = `${annual.toFixed(4)} a year (${freq} payments) ÷ ${livePrice.toFixed(2)}`;
      log(`  ✓ Fwd div yield (dividends): ${dividendYield.toFixed(2)}%`);
    }
  }
  if (regular.length < 2 && regular.length < paid.length) {
    // The fallbacks below count special dividends too
    log(`  … Only special dividends, or too few regular ones to go by`);
    return { dividendYield: 0, divNote: "No regular dividend", unavailable: false };
  }

  // Tier 2: quote.dividendYield (present on some FMP shapes, not stable /quote).
  if (dividendYield === 0) {
    const y2 = normDivYield(quote.dividendYield);
    if (y2 > 0) {
      dividendYield = y2;
      divNote       = `quote.dividendYield = ${quote.dividendYield}`;
      log(`  ✓ Fwd div yield (quote): ${dividendYield.toFixed(2)}%`);
    }
  }

  // Tier 3: profile.lastDividend — FMP stable's trailing annual dividend per
  // share (already annualised, so no frequency multiplier). Falls back to the
  // legacy `lastDiv` alias if present.
  const profileAnnualDiv = profile.lastDividend ?? profile.lastDiv ?? 0;
  if (dividendYield === 0 && profileAnnualDiv > 0 && livePrice > 0) {
    const annualConverted = (profileAnnualDiv / epsScale) * fxRate;
    dividendYield         = (annualConverted / livePrice) * 100;
    divNote               = `lastDividend ${profileAnnualDiv.toFixed(4)} ÷ ${epsScale} × ${fxRate.toFixed(4)} ÷ $${livePrice.toFixed(2)}`;
    log(`  ✓ Fwd div yield (profile lastDividend): ${dividendYield.toFixed(2)}%`);
  }

  // A dividend is known to exist (profile reports one) but no tier resolved a
  // yield — surface "unavailable" rather than silently reporting 0%.
  if (dividendYield === 0 && profileAnnualDiv > 0) {
    log(`  ⚠ Dividend present (lastDividend=${profileAnnualDiv}) but yield unresolved — marking unavailable`);
    return { dividendYield: 0, divNote: "Dividend data unavailable", unavailable: true };
  }

  if (dividendYield === 0) log(`  … No dividend data — yield defaulting to 0.00%`);
  return { dividendYield, divNote, unavailable: false };
}

// ─── Dice-roll screening ─────────────────────────────────────────────────────

const INCOME_LIMIT = 12; // 11 data points for a true 10-year CAGR

// Newest first, so the limit has to reach back from the furthest forecast to the current year
const ESTIMATE_LIMIT = 8;

function fetchIncome(t: string) {
  return fetchFMP<FMPIncomeStatement[]>(`income-statement?symbol=${t}&limit=${INCOME_LIMIT}`);
}

function fetchEstimates(t: string) {
  return fetchFMP<FMPEstimate[]>(`analyst-estimates?symbol=${t}&period=annual&limit=${ESTIMATE_LIMIT}`);
}

/**
 * Forecasts for years the company hasn't reported yet, soonest first. A year
 * that has ended still counts until its results are out; going by today's date
 * would skip a whole year of earnings every January.
 */
export function unreportedEstimates(estimates: FMPEstimate[], lastReportedYearEnd: string | undefined, now: Date): FMPEstimate[] {
  const time = (date: string | undefined) => new Date(date ?? "").getTime();
  const reported = time(lastReportedYearEnd);
  const cutoff = Number.isNaN(reported)
    ? now.getTime()
    // Year ends move by a few days, and results more than half a year late mean our data is stale
    : Math.max(reported + 45 * DAY_MS, now.getTime() - 180 * DAY_MS);
  return estimates.filter(e => time(e.date) > cutoff).sort((a, b) => time(a.date) - time(b.date));
}

const MAX_GROWTH = 100; // % a year, for past and forecast growth alike
const holdGrowth = (rate: number) => Math.max(-MAX_GROWTH, Math.min(MAX_GROWTH, rate));

/**
 * Growth in % from one forecast to the next; null if either is missing. Held to
 * ±100%: beyond that, one of the two years is close to zero or a loss.
 */
function forecastGrowth(next: number, prev: number): number | null {
  if (!next || !prev) return null;
  return holdGrowth(((next - prev) / Math.abs(prev)) * 100);
}

/**
 * Growth in % for next year and the year after. If either is expected to be a
 * loss, both are the yearly rate over the two years together: a fall into a loss
 * and the rise out of it can't be averaged.
 */
function forecastGrowths(current: number, next: number, after: number): [number | null, number | null] {
  if (next && after && (next < 0 || after < 0)) {
    const rate = after > 0 ? holdGrowth((Math.sqrt(after / current) - 1) * 100) : -100;
    return [rate, rate];
  }
  return [forecastGrowth(next, current), forecastGrowth(after, next)];
}

/**
 * Forecast growth in % a year, over two years where there are forecasts for
 * both. `loss` means the forecasts start or end in a loss, which has no rate.
 */
function yearlyForecastGrowth(current: number, next: number, after: number): { rate: number | null; loss: boolean } {
  const end = after || next;
  if (current < 0 || end < 0) return { rate: null, loss: true };
  if (!current || !end) return { rate: null, loss: false };
  return { rate: holdGrowth((Math.pow(end / current, after ? 1 / 2 : 1) - 1) * 100), loss: false };
}

export interface EarningsData {
  income: FMPIncomeStatement[];
  estimates: FMPEstimate[];
}

export async function fetchEarnings(ticker: string): Promise<EarningsData> {
  const [income, estimates] = await Promise.all([
    fetchIncome(ticker),
    fetchEstimates(ticker).catch(e => {
      // A passing server error must not be remembered as "no earnings expected"
      if (!(e instanceof StockDataError)) throw e;
      return [] as FMPEstimate[];
    }),
  ]);
  return { income: income ?? [], estimates: estimates ?? [] };
}

/**
 * The data calcTUP needs, computed by the same code as the full lookup so a
 * screened payback is the payback the user will see. Returns null, after only
 * two requests, for companies with neither trailing nor expected earnings:
 * those can never pay back.
 */
export async function lookupTickerForScreen(ticker: string): Promise<TickerData | null> {
  const t = ticker.trim().toUpperCase();
  const earnings = await fetchEarnings(t);

  const latest = earnings.income[0];
  const hasEarnings = latest != null && sanitizedNetIncome(latest, 1) > 0;
  const expectsEarnings = earnings.estimates.some(e => (e.epsAvg ?? 0) > 0);
  if (!hasEarnings && !expectsEarnings) return null;

  return lookupTicker(t, () => {}, { paybackOnly: true, earnings });
}

// ─── Exchange rates ───────────────────────────────────────────────────────────

const _fxCache = new Map<string, number>(); // for this page load

async function fetchPair(from: string, to: string): Promise<number | null> {
  const data = await fetchFMP<Array<{ price?: number }>>(`quote?symbol=${from}${to}`).catch(e => {
    // A missing pair is fine, but callers need to know about rate limits
    if (e instanceof RateLimitError) throw e;
    return [];
  });
  const rate = data?.[0]?.price;
  return rate != null && rate > 0 ? rate : null;
}

/** Live rate, directly or through USD, else an approximate built-in one. */
async function fetchFxRate(from: string, to: string): Promise<{ rate: number; live: boolean } | null> {
  const key = `${from}${to}`;
  const cached = _fxCache.get(key);
  if (cached) return { rate: cached, live: true };

  let rate = await fetchPair(from, to);
  if (rate == null && from !== "USD" && to !== "USD") {
    const [a, b] = await Promise.all([fetchPair(from, "USD"), fetchPair("USD", to)]);
    rate = a != null && b != null ? a * b : null;
  }
  if (rate != null) {
    _fxCache.set(key, rate);
    return { rate, live: true };
  }
  const approx = fallbackRate(from, to);
  return approx != null ? { rate: approx, live: false } : null;
}

// ─── Main data fetch ──────────────────────────────────────────────────────────

/**
 * Fetches all FMP endpoints in parallel and derives every calculator field.
 *
 * `paybackOnly` skips cash flows and price history, which don't affect payback.
 * `earnings` is for dice-roll screening: it reuses statements that were already
 * fetched, and a passing server error fails the lookup so the roll can retry it.
 */
export async function lookupTicker(
  ticker: string,
  log: (msg: string) => void,
  { paybackOnly = false, earnings }: { paybackOnly?: boolean; earnings?: EarningsData } = {},
): Promise<TickerData> {
  const t = ticker.trim().toUpperCase();
  if (!/^[A-Z0-9$.-]{1,10}$/.test(t)) {
    throw new StockDataError("Invalid ticker symbol. Use letters, numbers, $, ., or - only (max 10 characters).");
  }

  log(`Fetching data for ${t} from FMP endpoints...`);

  const [profile, quote, rawBalanceSheet, rawIncome, rawEstimates, divHistory, rawCashFlows, histData] = await Promise.all([
    // 1) Company Profile
    fetchFMP<FMPProfile[]>(`profile?symbol=${t}`).then(d => { log("  ✓ /profile — company info, market cap"); return d; }),

    // 2) Real-time Quote
    fetchFMP<FMPQuote[]>(`quote?symbol=${t}`).then(d => { log("  ✓ /quote — price, TTM EPS, shares, 200-SMA, dividendYield"); return d; }),

    // 3) Balance Sheet (6 years — 2 used for Piotroski, up to 5 for metric history)
    fetchFMP<FMPBalanceSheet[]>(`balance-sheet-statement?symbol=${t}&limit=6`).then(d => { log("  ✓ /balance-sheet-statement — debt, cash (6 yrs)"); return d; }),

    // 4) Income Statement (12 years — need 11 data points for true 10-year CAGR)
    (earnings ? Promise.resolve(earnings.income) : fetchIncome(t)).then(d => { log("  ✓ /income-statement — revenue, net income (12 yrs)"); return d; }),

    // 5) Analyst Estimates — swallow free-plan 404s, but let RateLimitError
    //    propagate so rollDice can classify the failure correctly.
    (earnings ? Promise.resolve(earnings.estimates) : fetchEstimates(t))
      .then(d => { log("  ✓ /analyst-estimates — forward EPS & revenue est."); return d; })
      .catch(e => {
        if (e instanceof RateLimitError) throw e;
        log("  ⚠ /analyst-estimates — not available (free plan)");
        return [] as FMPEstimate[];
      }),

    // 6) Dividend history — authoritative source for forward dividend yield.
    //    Non-fatal: swallow errors so a missing/free-plan dividend feed can't
    //    fail the whole lookup (yield then falls back to profile.lastDividend).
    fetchFMP<FMPDividend[] | FMPDividendHistory>(`dividends?symbol=${t}&limit=8`)
      .then(d => { log("  ✓ /dividends — dividend history for forward yield"); return d; })
      .catch(e => {
        if (e instanceof RateLimitError || (earnings && !(e instanceof StockDataError))) throw e;
        log("  ⚠ /dividends — not available");
        return [] as FMPDividend[];
      }),

    // 7) Cash Flow Statement (12 years — matches income statement window)
    paybackOnly ? Promise.resolve([] as FMPCashFlow[]) : fetchFMP<FMPCashFlow[]>(`cash-flow-statement?symbol=${t}&limit=12`)
      .then(d => { log("  ✓ /cash-flow-statement — operating/investing/financing flows"); return d; })
      .catch(e => {
        if (e instanceof RateLimitError) throw e;
        log("  ⚠ /cash-flow-statement — not available");
        return [] as FMPCashFlow[];
      }),

    // 8) Historical price (monthly-sampled, last 5 years). Uses /api/historical-price
    //    (a separate proxy route), so 429s come back as r.status — surface them as
    //    RateLimitError to match the FMP path's classification.
    paybackOnly ? Promise.resolve({ priceHistory: [] as HistoricalPricePoint[] }) : fetch(`/api/historical-price?symbol=${t}`)
      .then(r => {
        if (r.status === 429) throw new RateLimitError(null);
        return r.ok ? (r.json() as Promise<{ priceHistory: HistoricalPricePoint[] }>) : { priceHistory: [] as HistoricalPricePoint[] };
      })
      .then(d => { log("  ✓ /historical-price — monthly price history for graph"); return d; })
      .catch(e => {
        if (e instanceof RateLimitError) throw e;
        log("  ⚠ /historical-price — not available");
        return { priceHistory: [] as HistoricalPricePoint[] };
      }),

  ]);

  if (!profile?.[0] || !quote?.[0]) throw new StockDataError("Ticker not found or API limit reached.");

  const p   = profile[0];
  const q   = quote[0];
  const rawBs = rawBalanceSheet?.[0] ?? ({} as FMPBalanceSheet);

  // ── Currency normalisation ────────────────────────────────────────────────
  // Everything ends up in the currency the stock is priced in. Prices quoted in
  // pence or cents are scaled up, and company accounts are converted.
  const exchange = (p.exchangeShortName || p.exchange || "").toUpperCase();
  const { code: priceCurrency, priceUnit } = listingCurrency(p.currency, exchange);
  const price     = (q.price || p.price || 0) * priceUnit;
  const sma200    = (q.priceAvg200 || 0) * priceUnit;
  const reportedShares = q.sharesOutstanding || rawIncome?.[0]?.weightedAverageShsOut || 0;
  const mktCapVal = p.mktCap || p.marketCap || q.marketCap || price * reportedShares; // always in whole currency units
  const symbol    = currencySymbol(priceCurrency);
  const fB        = (n: number) => `${symbol}${compactAmount(n)}`;

  const reported = rawIncome?.[0]?.reportedCurrency || rawBs.reportedCurrency;
  let financialsCurrency = reported || ADR_FINANCIALS_CCY[t] || priceCurrency;

  // With no reported currency to go by, a debt or cash pile over 50× market cap
  // means the accounts are really in the company's home currency.
  const homeCcy = p.country ? COUNTRY_CCY[p.country] : undefined;
  if (!reported && !ADR_FINANCIALS_CCY[t] && homeCcy && homeCcy !== priceCurrency && mktCapVal > 0) {
    const rawDebt = rawBs.totalDebt || rawBs.longTermDebt || 0;
    const rawCash = rawBs.cashAndShortTermInvestments || rawBs.cashAndCashEquivalents || 0;
    if (rawDebt > mktCapVal * 50 || rawCash > mktCapVal * 50) {
      log(`  ⚠ Accounts look like ${homeCcy}, not ${priceCurrency} — converting`);
      financialsCurrency = homeCcy;
    }
  }

  let isConverted = false;
  let currencyNote = "";
  let currencyMismatchWarning = "";
  const fxRates: FxRates = {};
  if (financialsCurrency !== priceCurrency) {
    const fx = await fetchFxRate(financialsCurrency, priceCurrency);
    if (fx) {
      fxRates[financialsCurrency] = fx.rate;
      isConverted  = true;
      currencyNote = `Accounts converted from ${financialsCurrency} to ${priceCurrency} at ${fx.rate.toPrecision(4)}${fx.live ? "" : " (approximate rate)"}`;
      log(`  ✓ ${currencyNote}`);
    } else {
      currencyMismatchWarning = `This company reports in ${financialsCurrency} but trades in ${priceCurrency}, and no exchange rate was available. The figures below are not converted.`;
      log(`  ⚠ ${currencyMismatchWarning}`);
    }
  }
  fxRates[financialsCurrency] ??= 1;
  fxRates[priceCurrency]      ??= 1;

  // Some companies switched reporting currency part-way through their history
  // (Diageo went from GBP to USD), so older rows can need a rate of their own.
  const olderCurrencies = new Set(
    [rawIncome, rawBalanceSheet, rawCashFlows].flatMap(rows => (Array.isArray(rows) ? rows : []).map(row => row.reportedCurrency))
  );
  for (const ccy of olderCurrencies) {
    if (!ccy || fxRates[ccy] != null) continue;
    const fx = await fetchFxRate(ccy, priceCurrency);
    if (fx) fxRates[ccy] = fx.rate;
    else log(`  ⚠ No exchange rate for ${ccy} — leaving out the years reported in it`);
  }

  // From here on every amount is in priceCurrency.
  const inc          = convertStatements(rawIncome, fxRates, financialsCurrency);
  const balanceSheet = convertStatements(rawBalanceSheet, fxRates, financialsCurrency);
  const cashFlows    = convertStatements(rawCashFlows, fxRates, financialsCurrency);
  const estimates    = convertStatements(rawEstimates, fxRates, financialsCurrency);
  const bs           = balanceSheet[0] ?? ({} as FMPBalanceSheet);

  // ── Debt & Cash ───────────────────────────────────────────────────────────
  const sharesOut  = reportedShares || 1;
  const totalDebt  = (bs.totalDebt || bs.longTermDebt || 0);
  const totalCash  = (bs.cashAndShortTermInvestments || bs.cashAndCashEquivalents || 0);

  // ── Shares + Basic Earnings EPS ──────────────────────────────────────────
  // Derive TTM EPS from netIncome / shares (Basic Earnings), not quote.eps.
  // This reflects the company's actual profitability per share.
  const adrShares    = deriveShares(mktCapVal, price, sharesOut);
  const rawNetIncome = inc[0] ? sanitizedNetIncome(inc[0], sharesOut) : 0;
  const ttmEPS       = adrShares > 0 ? (rawNetIncome) / adrShares : 0;

  if (import.meta.env.DEV) console.log(
    `[TUP EPS] ${t} | netIncome=${rawNetIncome} sharesOut=${sharesOut} adrShares=${adrShares.toFixed(0)}` +
    ` | netIncome_${priceCurrency}=${(rawNetIncome).toFixed(0)}` +
    ` | ÷adrShares → finalEPS=${ttmEPS.toFixed(4)} ${priceCurrency}`
  );

  // ── Analyst estimates ─────────────────────────────────────────────────────
  const futureEst = unreportedEstimates(estimates, rawIncome?.[0]?.date, new Date());
  const estFwd    = futureEst[0]    ?? null;   // EPS_T   (current fiscal year)
  const estFwd2   = futureEst[1]    ?? null;   // EPS_T+1 (next fiscal year)
  const estFwd3   = futureEst[2]    ?? null;   // EPS_T+2 (year after next)

  // Per share in the price currency; 0 when missing. FMP's estimates for ADRs
  // are already per ADR, so no ratio applies.
  const epsOf = (e: FMPEstimate | null): number => e?.epsAvg || 0;
  const epsOfBear = (e: FMPEstimate | null): number => e?.epsLow || 0;
  const epsOfBull = (e: FMPEstimate | null): number => e?.epsHigh || 0;

  // Forward EPS: analyst consensus, normalized to current shares.
  const forwardEPS    = (estFwd ? epsOf(estFwd) : 0) || (ttmEPS > 0 ? ttmEPS * 1.1 : 0);
  const latestRevenue = (inc[0]?.revenue || 0);
  const revenuePerShare = adrShares > 0 ? latestRevenue / adrShares : 0;

  // ── Historical EPS growth — per-share basis (net income ÷ shares) ────────
  // Uses diluted EPS per year so buyback-driven growth is captured, matching
  // the methodology: "Derived from diluted EPS on the income statement."
  // sanitizedNetIncome cross-checks against epsDiluted to guard against
  // corrupted netIncome values from FMP.
  const epsHistory = inc.map(y => {
    const ni = sanitizedNetIncome(y, sharesOut);
    const sh = y.weightedAverageShsOutDil || y.weightedAverageShsOut || sharesOut;
    return sh > 0 ? ni / sh : 0;
  });

  if (import.meta.env.DEV) {
    console.log(`[TUP HIST] ${t} | epsHistory.length=${epsHistory.length}`,
      epsHistory.map((eps, i) => `${inc[i]?.calendarYear ?? `Y${i}`}: ${eps.toFixed(4)}`));
  }

  const epsGrowthRates: number[] = [];
  const epsGrowthHistory: EpsGrowthPoint[] = [];
  for (let i = 0; i < epsHistory.length - 1; i++) {
    const cur = epsHistory[i], prev = epsHistory[i + 1];
    if (prev !== 0) {
      const gr = (cur - prev) / Math.abs(prev);
      if (isFinite(gr)) {
        const yr = inc[i]?.calendarYear ?? inc[i]?.fiscalYear ?? (inc[i]?.date ? new Date(inc[i].date!).getFullYear() : null);
        epsGrowthHistory.push({ year: yr != null ? String(yr) : `Y${i}`, growth: gr });
        // Winsorize: clamp each YoY rate to ±100% so extreme years contribute
        // directional drag without dominating the average
        epsGrowthRates.push(Math.max(-1, Math.min(1, gr)));
      }
    }
  }
  const sortedGrVals = [...epsGrowthRates].sort((a, b) => a - b);
  const grMid    = Math.floor(sortedGrVals.length / 2);
  const grMedian = sortedGrVals.length === 0 ? null
    : sortedGrVals.length % 2 !== 0
      ? sortedGrVals[grMid]
      : (sortedGrVals[grMid - 1] + sortedGrVals[grMid]) / 2;
  const fallbackHistGrowth = grMedian != null ? grMedian * 100 : 10;

  // ── CAGR helper — endpoint CAGR (positive-to-positive only) ──────────
  // Formula: (EPS_end / EPS_start)^(1/n) - 1
  // Returns null when either endpoint is ≤ 0 (CAGR is undefined).
  const growthCAGR = (end: number, begin: number, n: number): number | null => {
    if (n <= 0 || end <= 0 || begin <= 0) return null;
    return (Math.pow(end / begin, 1 / n) - 1) * 100;
  };

  // ── Anchored CAGR — shifts the start year when the full-window CAGR is
  // extreme (|rate| > 100%) due to a near-zero or negative anchor EPS.
  // Walks inward from the oldest year toward the most recent, looking for
  // the nearest positive-EPS anchor that yields |CAGR| ≤ 100%.
  // Requires at least 2 compounding periods to be meaningful.
  const CAGR_CAP = MAX_GROWTH; // beyond this, the anchor is likely a low-base outlier
  const anchoredCAGR = (targetIdx: number): { rate: number; span: number } | null => {
    const end = epsHistory[0];
    if (end <= 0) return null;
    // Try the full window first
    const fullRate = growthCAGR(end, epsHistory[targetIdx], targetIdx);
    if (fullRate !== null && Math.abs(fullRate) <= CAGR_CAP) {
      return { rate: fullRate, span: targetIdx };
    }
    // Walk inward: try progressively shorter windows (min 2 periods)
    for (let i = targetIdx - 1; i >= 2; i--) {
      const rate = growthCAGR(end, epsHistory[i], i);
      if (rate !== null && Math.abs(rate) <= CAGR_CAP) {
        return { rate, span: i };
      }
    }
    return null;
  };

  // ── Winsorized median YoY EPS growth — final fallback ─────────────────
  // When endpoint CAGR is undefined (negative/zero endpoints) or no anchor
  // shift produces a reasonable rate, fall back to the median of YoY growth
  // rates winsorized to ±100%. Extreme years (turnarounds, collapses) still
  // contribute directional drag without dominating the result.
  const winsorizedMedianGrowth = (maxIdx: number): number => {
    const rates: number[] = [];
    for (let i = 0; i < maxIdx && i < epsHistory.length - 1; i++) {
      const cur = epsHistory[i], prev = epsHistory[i + 1];
      if (prev !== 0) {
        const gr = (cur - prev) / Math.abs(prev);
        if (isFinite(gr)) {
          rates.push(Math.max(-1, Math.min(1, gr)));
        }
      }
    }
    if (rates.length === 0) return fallbackHistGrowth;
    rates.sort((a, b) => a - b);
    const mid = Math.floor(rates.length / 2);
    return (rates.length % 2 !== 0 ? rates[mid] : (rates[mid - 1] + rates[mid]) / 2) * 100;
  };

  // ── 10-year EPS CAGR ─────────────────────────────────────────────────
  // Cascade: endpoint CAGR (full window) → shifted-anchor CAGR → winsorized median
  let avgHistGrowth = fallbackHistGrowth;
  const maxIdx10 = epsHistory.length - 1;  // use full available span
  if (maxIdx10 >= 1) {
    const anchored = anchoredCAGR(maxIdx10);
    if (anchored) {
      avgHistGrowth = anchored.rate;
    } else {
      avgHistGrowth = winsorizedMedianGrowth(maxIdx10);
    }
  }

  // ── 5-year EPS CAGR — index 5 = 6 data points = 5 compounding periods ──
  let avgHistGrowth5yr = avgHistGrowth;  // fallback to 10yr if not enough data
  const maxIdx5 = Math.min(epsHistory.length - 1, 5);
  if (maxIdx5 >= 1 && maxIdx5 !== maxIdx10) {
    const anchored = anchoredCAGR(maxIdx5);
    if (anchored) {
      avgHistGrowth5yr = anchored.rate;
    } else {
      avgHistGrowth5yr = winsorizedMedianGrowth(maxIdx5);
    }
  }

  if (import.meta.env.DEV) {
    const anch10 = anchoredCAGR(maxIdx10);
    const anch5  = anchoredCAGR(maxIdx5);
    console.log(`[TUP CAGR] ${t} | maxIdx10=${maxIdx10} maxIdx5=${maxIdx5} | 10yr=${avgHistGrowth.toFixed(2)}%${anch10 && anch10.span < maxIdx10 ? ` (shifted→${anch10.span}yr)` : anch10 ? '' : ' (winsorized median)'} 5yr=${avgHistGrowth5yr.toFixed(2)}%${anch5 && anch5.span < maxIdx5 ? ` (shifted→${anch5.span}yr)` : anch5 ? '' : ' (winsorized median)'}`);
  }

  // ── Forward growth — estimate-to-estimate ratios ────────────────────────
  // Framework:
  //   EPS_T   = estFwd  (current fiscal year estimate)
  //   EPS_T+1 = estFwd2 (next fiscal year estimate)
  //   EPS_T+2 = estFwd3 (year after next estimate)
  //   G1 = (EPS_T+1 - EPS_T) / EPS_T
  //   G2 = (EPS_T+2 - EPS_T+1) / EPS_T+1
  //   analystGrowth = G1  (used in TUP blend: (G_hist + G1) / 2)
  const epsT         = epsOf(estFwd);     // EPS_T   (current year)
  const epsTp1       = epsOf(estFwd2);    // EPS_T+1 (next year)
  const epsTp2       = epsOf(estFwd3);    // EPS_T+2 (year after)

  let analystGrowth  = avgHistGrowth * 0.8;
  let fwdGrowthSource: ForecastSource = "past";
  const [estimatedG1, fwdGrowthY2] = epsT > 0 ? forecastGrowths(epsT, epsTp1, epsTp2) : [null, null];
  if (estimatedG1 != null) {
    analystGrowth = estimatedG1;
    fwdGrowthSource = "earnings";
  } else {
    // Revenue fallback when EPS estimates are missing or start from a loss
    const estRev  = (estFwd?.revenueAvg  || 0);
    const estRev2 = (estFwd2?.revenueAvg || 0);
    if (estRev2 > 0 && estRev > 0) {
      analystGrowth = holdGrowth(((estRev2 / estRev) - 1) * 100);
      fwdGrowthSource = "revenue";
    } else if (estRev > 0 && latestRevenue > 0) {
      analystGrowth = holdGrowth(((estRev - latestRevenue) / latestRevenue) * 100);
      fwdGrowthSource = "revenue";
    }
  }

  // ── Forward growth components for variable rate sequence ─────────────────
  const fwdGrowthY1 = analystGrowth; // G1: (EPS_T+1 / EPS_T) - 1
  const { rate: fwdCAGRValue, loss: fwdLoss } = yearlyForecastGrowth(epsT, epsTp1, epsTp2);

  // ── Bear / Bull forward growth scenarios ────────────────────────────────
  // Use base-case EPS_T (epsAvg) as denominator for all scenarios so that
  // bear < base < bull is always maintained. Only future estimates vary.
  let fwdGrowthY1Bear: number | null = null;
  let fwdGrowthY2Bear: number | null = null;
  let fwdGrowthY1Bull: number | null = null;
  let fwdGrowthY2Bull: number | null = null;

  const epsTp1Bear  = epsOfBear(estFwd2);
  const epsTp2Bear  = epsOfBear(estFwd3);
  const epsTp1Bull  = epsOfBull(estFwd2);
  const epsTp2Bull  = epsOfBull(estFwd3);

  if (epsT > 0) {
    // Bear: G1 = (epsLow_T+1 / epsAvg_T) - 1
    [fwdGrowthY1Bear, fwdGrowthY2Bear] = forecastGrowths(epsT, epsTp1Bear, epsTp2Bear);

    // Bull: G1 = (epsHigh_T+1 / epsAvg_T) - 1
    [fwdGrowthY1Bull, fwdGrowthY2Bull] = forecastGrowths(epsT, epsTp1Bull, epsTp2Bull);
  }

  const { rate: fwdCAGRBear, loss: fwdLossBear } = yearlyForecastGrowth(epsT, epsTp1Bear, epsTp2Bear);
  const { rate: fwdCAGRBull, loss: fwdLossBull } = yearlyForecastGrowth(epsT, epsTp1Bull, epsTp2Bull);

  // ── Inception growth — revenue CAGR across all available years ───────────
  let inceptionGrowth = 30;
  if (inc.length >= 3) {
    const oldest = inc[inc.length - 1]?.revenue;
    const newest = inc[0]?.revenue;
    if (oldest != null && oldest > 0 && newest != null && newest > 0) {
      inceptionGrowth = (Math.pow(newest / oldest, 1 / (inc.length - 1)) - 1) * 100;
    }
  }

  // ── Forward Dividend Yield ────────────────────────────────────────────────
  // Dividends and quotes share the listing's own units (pence and pence), so
  // the raw price gives the right yield and no conversion applies.
  const { dividendYield, divNote } = resolveDividendYield({
    divHistory, quote: q, profile: p, livePrice: q.price || p.price || 0, epsScale: 1, fxRate: 1, log,
  });

  // ── Valuation indicators ──────────────────────────────────────────────────
  const blendedGrowth   = fallbackHistGrowth;
  const peterLynchRatio = ttmEPS > 0 && blendedGrowth > 0
    ? (price / ttmEPS) / blendedGrowth
    : null;

  // Piotroski F-Score
  const bs0 = bs;
  const bs1: FMPBalanceSheet = balanceSheet[1] ?? ({} as FMPBalanceSheet);
  let piotroski: number | null = null;
  const ta0 = bs0.totalAssets || 0;
  const ta1  = bs1.totalAssets || 0;
  const inc0 = inc[0] ?? {};
  const inc1 = inc[1] ?? {};
  const cf0  = cashFlows[0] ?? ({} as FMPCashFlow);
  if (ta0 > 0) {
    let fs = 0;

    // Profitability (4 pts)
    const roa0 = (inc0.netIncome || 0) / ta0;
    const roa1 = ta1 > 0 ? (inc1.netIncome || 0) / ta1 : null;
    const cfo0 = cf0.operatingCashFlow || cf0.netCashProvidedByOperatingActivities || 0;
    if (roa0 > 0)                         fs++;
    if (cfo0 > 0)                         fs++;
    if (roa1 !== null && roa0 > roa1)     fs++;
    if ((cfo0 / ta0) > roa0)              fs++;

    // Leverage / Liquidity (3 pts)
    const ltd0  = bs0.longTermDebt || 0;
    const ltd1  = bs1.longTermDebt || 0;
    const ltdR0 = ta0 > 0 ? ltd0 / ta0 : 0;
    const ltdR1 = ta1 > 0 ? ltd1 / ta1 : null;
    const tcl0  = bs0.totalCurrentLiabilities || 0;
    const tcl1  = bs1.totalCurrentLiabilities || 0;
    const tca0  = bs0.totalCurrentAssets || 0;
    const tca1  = bs1.totalCurrentAssets || 0;
    const cr0   = tcl0 > 0 ? tca0 / tcl0 : 0;
    const cr1   = tcl1 > 0 ? tca1 / tcl1 : null;
    const sh0   = inc0.weightedAverageShsOut || inc0.weightedAverageShsOutDil || sharesOut;
    const sh1   = inc1.weightedAverageShsOut || inc1.weightedAverageShsOutDil || 0;
    if (ltdR1 !== null && ltdR0 < ltdR1)  fs++;
    if (cr1 !== null && cr0 > cr1)        fs++;
    if (sh1 > 0 && sh0 <= sh1 * 1.02)    fs++;

    // Operating Efficiency (2 pts)
    const gm0 = (inc0.revenue || 0) > 0 ? (inc0.grossProfit || 0) / (inc0.revenue as number) : 0;
    const gm1 = (inc1.revenue || 0) > 0 ? (inc1.grossProfit || 0) / (inc1.revenue as number) : null;
    const at0 = ta0 > 0 ? (inc0.revenue || 0) / ta0 : 0;
    const at1 = ta1 > 0 ? (inc1.revenue || 0) / ta1 : null;
    if (gm1 !== null && gm0 > gm1)        fs++;
    if (at1 !== null && at0 > at1)        fs++;

    piotroski = fs;
  }

  // ── Derived financial ratios (used by GuruRadar) ──────────────────────────
  const equity_raw = bs0.totalStockholdersEquity || 0;
  const equity_fx  = equity_raw;
  const beta_val: number | null = p.beta ?? null;
  const tcl0_r = bs0.totalCurrentLiabilities || 0;
  const tca0_r = bs0.totalCurrentAssets || 0;
  const currentRatio: number | null = tcl0_r > 0 ? tca0_r / tcl0_r : null;
  const debtToEquity: number | null = equity_fx > 0 ? totalDebt / equity_fx : null;
  const netIncomeForRatios = (inc[0] ? sanitizedNetIncome(inc[0], sharesOut) : 0);
  const returnOnEquity: number | null = equity_fx > 0 ? netIncomeForRatios / equity_fx : null;
  const returnOnAssets: number | null = ta0 > 0 ? netIncomeForRatios / (ta0) : null;
  const grossMargin: number | null = latestRevenue > 0 ? ((inc[0]?.grossProfit || 0)) / latestRevenue : null;
  const profitMargin: number | null = latestRevenue > 0 ? netIncomeForRatios / latestRevenue : null;
  const bookValuePerShare: number | null = adrShares > 0 ? equity_fx / adrShares : null;
  const peRatio: number | null = ttmEPS > 0 ? price / ttmEPS : null;
  const pbRatio: number | null = bookValuePerShare != null && bookValuePerShare > 0 ? price / bookValuePerShare : null;
  const fcf0_val = cashFlows[0];
  const freeCashFlowPerShare: number | null = adrShares > 0 && fcf0_val?.freeCashFlow != null
    ? (fcf0_val.freeCashFlow) / adrShares : null;

  // ── Target margin & breakeven ─────────────────────────────────────────────
  const netIncome    = (inc[0] ? sanitizedNetIncome(inc[0], sharesOut) : 0);
  const netMargin    = latestRevenue > 0 ? (netIncome / latestRevenue) * 100 : 0;
  const targetMargin = netMargin > 0 ? Math.min(netMargin * 1.2, 40) : 15;
  const breakEvenYear = netIncome > 0 ? 0 : 2;

  log("");
  log(`✓ ${p.companyName} — ${p.sector} / ${p.industry}`);
  if (isConverted) log(`  ${currencyNote}`);
  log(`  Market Cap: ${fB(mktCapVal)}  |  Debt: ${fB(totalDebt)}  |  Cash: ${fB(totalCash)}`);
  log(`  Shares: ${(adrShares / 1e9).toFixed(3)}B  |  TTM EPS: ${symbol}${f(ttmEPS)}  |  Fwd EPS: ${symbol}${forwardEPS.toFixed(2)}`);
  log(`  Hist Growth: ${avgHistGrowth.toFixed(1)}%  |  Analyst Growth: ${analystGrowth.toFixed(1)}%  |  Fwd Div Yield: ${dividendYield.toFixed(2)}%`);
  log(`  Price: ${symbol}${f(price)}  |  200-SMA: ${sma200 ? symbol + f(sma200) : "N/A"}`);

  // ── Operating margin (percentage) ─────────────────────────────────────
  const operatingIncomeVal = (inc[0]?.operatingIncome || 0);
  const operatingMargin = latestRevenue > 0 ? (operatingIncomeVal / latestRevenue) * 100 : null;

  // ── Lifecycle stage (multi-factor — Damodaran framework) ────────────────
  const lifecycleStage = classifyLifecycle({
    revenueHistory: inc.map(y => (y.revenue || 0)),
    netIncome: (inc[0] ? sanitizedNetIncome(inc[0], sharesOut) : 0),
    operatingIncome: operatingIncomeVal,
    dividendYield,
  });

  return {
    companyName: p.companyName || t,
    ticker: t,
    sector: p.sector || "",
    industry: p.industry || "",
    marketCap: mktCapVal,
    debt: totalDebt,
    cash: totalCash,
    shares: adrShares,
    ttmEPS,
    forwardEPS: parseFloat(forwardEPS.toFixed(4)),
    historicalGrowth: parseFloat(avgHistGrowth.toFixed(2)),
    historicalGrowth5yr: parseFloat(avgHistGrowth5yr.toFixed(2)),
    epsYearsShort: maxIdx5,
    epsYearsLong: maxIdx10,
    analystGrowth: parseFloat(analystGrowth.toFixed(2)),
    fwdGrowthY1: parseFloat(fwdGrowthY1.toFixed(2)),
    fwdGrowthY2: fwdGrowthY2 != null ? parseFloat(fwdGrowthY2.toFixed(2)) : null,
    fwdGrowthSource,
    fwdLoss,
    fwdCAGR: fwdCAGRValue != null ? parseFloat(fwdCAGRValue.toFixed(2)) : null,
    fwdGrowthY1Bear: fwdGrowthY1Bear != null ? parseFloat(fwdGrowthY1Bear.toFixed(2)) : null,
    fwdGrowthY2Bear: fwdGrowthY2Bear != null ? parseFloat(fwdGrowthY2Bear.toFixed(2)) : null,
    fwdLossBear,
    fwdCAGRBear: fwdCAGRBear != null ? parseFloat(fwdCAGRBear.toFixed(2)) : null,
    fwdGrowthY1Bull: fwdGrowthY1Bull != null ? parseFloat(fwdGrowthY1Bull.toFixed(2)) : null,
    fwdGrowthY2Bull: fwdGrowthY2Bull != null ? parseFloat(fwdGrowthY2Bull.toFixed(2)) : null,
    fwdLossBull,
    fwdCAGRBull: fwdCAGRBull != null ? parseFloat(fwdCAGRBull.toFixed(2)) : null,
    revenuePerShare: parseFloat(revenuePerShare.toFixed(4)),
    targetMargin: parseFloat(targetMargin.toFixed(1)),
    inceptionGrowth: parseFloat(inceptionGrowth.toFixed(2)),
    breakEvenYear,
    currentPrice: price,
    sma200,
    dividendYield: parseFloat(dividendYield.toFixed(2)),
    operatingMargin: operatingMargin != null ? parseFloat(operatingMargin.toFixed(1)) : null,
    lifecycleStage,
    divNote,
    peterLynchRatio: peterLynchRatio != null ? parseFloat(Number(peterLynchRatio).toFixed(2)) : null,
    piotroski,
    currency: priceCurrency,
    fxRates,
    isConverted,
    currencyNote,
    currencyMismatchWarning,
    cashFlowHistory: cashFlows,
    incomeHistory: inc,
    balanceSheetHistory: balanceSheet,
    epsGrowthHistory,
    description: p.description || "",
    exchange,
    priceHistory: (histData.priceHistory ?? []).map(pt => ({ ...pt, close: pt.close * priceUnit })),
    beta: beta_val,
    currentRatio,
    debtToEquity,
    returnOnEquity,
    returnOnAssets,
    grossMargin,
    profitMargin,
    bookValuePerShare,
    peRatio,
    pbRatio,
    freeCashFlowPerShare,
  };
}
