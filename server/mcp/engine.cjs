// Generated from src/ by `npm run build:mcp`. Do not edit.
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: !0 });
}, __copyProps = (to, from, except, desc) => {
  if (from && typeof from == "object" || typeof from == "function")
    for (let key of __getOwnPropNames(from))
      !__hasOwnProp.call(to, key) && key !== except && __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: !0 }), mod);

// src/mcp/engine.ts
var engine_exports = {};
__export(engine_exports, {
  VERDICT: () => VERDICT,
  analyzeStock: () => analyzeStock,
  calcTUP: () => calcTUP,
  compactAmount: () => compactAmount,
  currencySymbol: () => currencySymbol,
  lifecycleFromRates: () => lifecycleFromRates,
  toInputState: () => toInputState
});
module.exports = __toCommonJS(engine_exports);

// src/lib/constants.ts
var FMP = "https://financialmodelingprep.com/stable";
var VERDICT = {
  strong_buy: { label: "Deeply Discounted", color: "#10d97e", icon: "\u25B2\u25B2" },
  buy: { label: "Fairly Priced", color: "#00BFA5", icon: "\u25B2" },
  hold: { label: "Stretched", color: "#f5a020", icon: "\u2501" },
  stretched: { label: "Fully Priced", color: "#e85a3a", icon: "\u25BD" },
  spec_buy: { label: "Discounted", color: "#f5a020", icon: "\u2192" },
  avoid: { label: "Priced for Perfection", color: "#FF4D00", icon: "\u25BC" }
}, ADR_FINANCIALS_CCY = {
  // ── Existing (verified) ──
  NVO: "DKK",
  // Novo Nordisk — Copenhagen → DKK financials
  ASML: "EUR",
  // ASML — Euronext → EUR financials
  TSM: "TWD",
  // TSMC — Taiwan → TWD financials
  // ── Asia-Pacific ──
  TM: "JPY",
  // Toyota — Tokyo → JPY financials
  SONY: "JPY",
  // Sony — Tokyo → JPY financials
  BABA: "CNH",
  // Alibaba — Hong Kong → RMB/CNH financials
  KB: "KRW",
  // KB Financial — Seoul → KRW financials
  // ── Europe ──
  SAP: "EUR",
  // SAP — Frankfurt → EUR financials
  UL: "EUR",
  // Unilever — London but reports EUR
  // ── Latin America ──
  AMX: "MXN"
  // América Móvil — Mexico City → MXN financials
}, COUNTRY_CCY = {
  JP: "JPY",
  CN: "CNH",
  TW: "TWD",
  KR: "KRW",
  IN: "INR",
  AU: "AUD",
  GB: "GBP",
  DE: "EUR",
  FR: "EUR",
  NL: "EUR",
  BE: "EUR",
  FI: "EUR",
  IE: "EUR",
  IT: "EUR",
  ES: "EUR",
  PT: "EUR",
  CH: "CHF",
  SE: "SEK",
  DK: "DKK",
  NO: "NOK",
  CA: "CAD",
  HK: "HKD",
  SG: "SGD",
  MX: "MXN",
  BR: "BRL",
  ZA: "ZAR",
  IL: "ILS"
}, EXCHANGE_CCY = {
  NYSE: "USD",
  NASDAQ: "USD",
  AMEX: "USD",
  NYSEAMERICAN: "USD",
  BATS: "USD",
  OTC: "USD",
  TSX: "CAD",
  TSXV: "CAD",
  LSE: "GBP",
  EURONEXT: "EUR",
  XETRA: "EUR",
  FRA: "EUR",
  EPA: "EUR",
  AMS: "EUR",
  BRU: "EUR",
  CPSE: "DKK",
  OMX: "SEK",
  OSLO: "NOK",
  HEL: "EUR",
  JPX: "JPY",
  TSE: "JPY",
  ASX: "AUD",
  HKG: "HKD",
  HKEX: "HKD",
  SGX: "SGD",
  BSE: "INR",
  NSE: "INR",
  KRX: "KRW"
}, FALLBACK_FX = {
  DKKUSD: 0.145,
  SEKUSD: 0.091,
  NOKUSD: 0.091,
  EURUSD: 1.09,
  CADUSD: 0.74,
  GBPUSD: 1.26,
  JPYUSD: 67e-4,
  AUDUSD: 0.63,
  HKDUSD: 0.128,
  SGDUSD: 0.74,
  CHFUSD: 1.11,
  CNHUSD: 0.138,
  CNYUSD: 0.138,
  ZARUSD: 0.055,
  ILSUSD: 0.27,
  TWDUSD: 0.031,
  INRUSD: 0.012,
  KRWUSD: 73e-5,
  MXNUSD: 0.058,
  BRLUSD: 0.175
};
var LC_ZONES = [
  { key: "startup", label: "Start-Up", center: 1 / 12 },
  { key: "young_growth", label: "Young", center: 3 / 12 },
  { key: "high_growth", label: "High", center: 5 / 12 },
  { key: "mature_growth", label: "Mature", center: 7 / 12 },
  { key: "mature_stable", label: "Stable", center: 9 / 12 },
  { key: "decline", label: "Decline", center: 11 / 12 }
];

// src/lib/companyScorecard/vdr.ts
var HOLD_PERIOD = {
  startup: 7,
  young_growth: 5,
  high_growth: 3,
  mature_growth: 5,
  mature_stable: 3,
  decline: 3
}, LASTING_GROWTH = 0.3;
function limitFastGrowth(initial, year, fade) {
  let lasting = Math.min(initial, LASTING_GROWTH);
  return fade(lasting) + (year === 1 ? initial - lasting : 0);
}
var MIN_VDR = 0.02, BASE_FADE_FLOOR = 0.05;
function vdrFactor(initial) {
  return initial >= 0.2 ? 0.15 : 0.1;
}
function marginModifier(opMargin) {
  return opMargin == null ? 1 : opMargin >= 20 ? 0.8 : opMargin >= 10 ? 1 : opMargin >= 5 ? 1.1 : 1.2;
}
function profitabilityModifier(ttmEPS) {
  return ttmEPS <= 0 ? 1.25 : 1;
}
function dynamicFloor(dividendYield) {
  let yieldDecimal = dividendYield / 100;
  return Math.max(yieldDecimal, BASE_FADE_FLOOR);
}
function fadedGrowth(initial, year, ctx) {
  let floor = dynamicFloor(ctx.dividendYield);
  if (initial <= floor) return initial;
  let hold = ctx.stage ? HOLD_PERIOD[ctx.stage] : 0;
  if (year <= hold) return initial;
  let mMod = marginModifier(ctx.operatingMargin), pMod = profitabilityModifier(ctx.ttmEPS), vdr = Math.max(MIN_VDR, initial * vdrFactor(initial) * mMod * pMod), decay = (year - hold) * vdr;
  return Math.max(initial - decay, floor);
}
var FF_DECAY = 0.05, RF_FLOOR = 0.03;
function fixedFrictionGrowth(initial, year, ctx) {
  let floor = RF_FLOOR + ctx.dividendYield / 100;
  if (initial <= floor) return initial;
  let hold = ctx.stage ? HOLD_PERIOD[ctx.stage] : 0;
  if (year <= hold) return initial;
  let decay = (year - hold) * FF_DECAY;
  return Math.max(initial - decay, floor);
}

// src/lib/verdictCard/calcTUP.ts
function netDebtPerShare(inp) {
  return inp.isFinancial ? 0 : (inp.debt - inp.cash) / inp.shares;
}
function twoYearRate(y1, y2) {
  return Math.sqrt(Math.max(0, 1 + y1) * Math.max(0, 1 + y2)) - 1;
}
function blendGrowth(inp) {
  let usesPastGrowth = (inp.ttmEPS + inp.forwardEPS) / 2 <= 0, y1 = usesPastGrowth ? inp.historicalGrowth : inp.fwdGrowthY1, y2 = usesPastGrowth ? inp.historicalGrowth : inp.fwdGrowthY2 ?? y1, histBlended = (inp.historicalGrowth + y1) / 2, fwdCompound = twoYearRate(y1 / 100, y2 / 100) * 100;
  return { usesPastGrowth, y1, y2, histBlended, fwdCompound, blended: (histBlended + fwdCompound) / 2 };
}
function calcTUP(inp, mode, targetPriceOverride) {
  let {
    marketCap,
    shares,
    ttmEPS,
    forwardEPS,
    analystGrowth,
    revenuePerShare,
    targetMargin,
    inceptionGrowth,
    breakEvenYear,
    currentPrice,
    sma200,
    dividendYield,
    operatingMargin,
    lifecycleStage,
    growthOverrides,
    decayMode
  } = inp;
  if (!shares || shares <= 0) return null;
  let adjPrice = marketCap / shares + netDebtPerShare(inp), paybackTarget = targetPriceOverride != null && targetPriceOverride > 0 ? targetPriceOverride : adjPrice, epsBase, threshold, startYr, grY1, grY2, grTerminal, divBonus = (dividendYield || 0) / 100;
  if (mode === "standard")
    epsBase = (ttmEPS + forwardEPS) / 2, threshold = 10, startYr = 1, grTerminal = blendGrowth(inp).blended / 100 + divBonus, grY1 = grTerminal, grY2 = grTerminal;
  else {
    epsBase = revenuePerShare * (targetMargin / 100), threshold = 8, startYr = Math.max(1, breakEvenYear || 1);
    let uniformGr = ((inceptionGrowth + analystGrowth) / 2 + (dividendYield || 0)) / 100;
    grY1 = uniformGr, grY2 = uniformGr, grTerminal = uniformGr;
  }
  let gr = grTerminal, paybackNote = null;
  paybackTarget === adjPrice && marketCap <= 0 ? paybackNote = "Market value isn't available for this stock, so payback cannot be calculated." : paybackTarget < 0 && (paybackNote = "Adjusted share price is negative \u2014 cash exceeds enterprise value, so payback cannot be calculated.");
  let fallingKnife = currentPrice > 0 && sma200 > 0 && currentPrice < sma200, vdrCtx = {
    stage: lifecycleStage,
    operatingMargin,
    dividendYield,
    ttmEPS
  }, fade = decayMode === "vdr" ? fadedGrowth : fixedFrictionGrowth, accumulate = (limited) => {
    let rows2 = [], cum = 0, eps = epsBase, payback2 = null;
    for (let y = 1; y <= 30; y++) {
      let yearGr;
      growthOverrides && growthOverrides[y] !== void 0 ? yearGr = growthOverrides[y] / 100 : decayMode === "none" ? yearGr = grTerminal : limited ? yearGr = limitFastGrowth(grTerminal - divBonus, y, (lasting) => fade(lasting + divBonus, y, vdrCtx)) : yearGr = fade(grTerminal, y, vdrCtx), eps *= Math.max(0, 1 + yearGr);
      let annual = y >= startYr ? eps : 0;
      cum += annual, rows2.push({ year: y, growthRate: yearGr * 100, annual, cum, remaining: Math.max(0, paybackTarget - cum) }), cum >= paybackTarget && !payback2 && (payback2 = y);
    }
    return { rows: rows2, payback: payback2 };
  }, { rows, payback: limitedPayback } = accumulate(!0), payback = limitedPayback, growthLimit = decayMode !== "none" && grTerminal - divBonus > LASTING_GROWTH ? { paybackWithout: accumulate(!1).payback } : null, tamWarning = rows.slice(0, 10).reduce((rev, r) => rev * Math.max(0, 1 + r.growthRate / 100), revenuePerShare * shares) > 5e12;
  paybackNote && (payback = null);
  let fundamentalVerdict;
  !payback || payback > 30 ? fundamentalVerdict = "avoid" : payback <= threshold * 0.7 ? fundamentalVerdict = "strong_buy" : payback <= threshold * 0.9 ? fundamentalVerdict = "buy" : payback <= threshold * 1.2 ? fundamentalVerdict = "hold" : payback <= threshold * 1.5 ? fundamentalVerdict = "stretched" : fundamentalVerdict = "avoid";
  let verdict;
  return fallingKnife && (fundamentalVerdict === "strong_buy" || fundamentalVerdict === "buy") ? verdict = "spec_buy" : fallingKnife ? verdict = "avoid" : verdict = fundamentalVerdict, { adjPrice, epsBase, gr, grY1, grY2, grTerminal, threshold, payback, paybackNote, rows, verdict, fallingKnife, tamWarning, growthLimit, startYr, sma200 };
}

// src/lib/verdictCard/toInputState.ts
function toInputState(data) {
  return {
    marketCap: data.marketCap,
    debt: data.debt,
    cash: data.cash,
    shares: data.shares,
    ttmEPS: data.ttmEPS,
    forwardEPS: data.forwardEPS,
    historicalGrowth: data.historicalGrowth5yr,
    analystGrowth: data.analystGrowth,
    fwdGrowthY1: data.fwdGrowthY1,
    fwdGrowthY2: data.fwdGrowthY2,
    fwdCAGR: data.fwdCAGR,
    fwdGrowthSource: data.fwdGrowthSource,
    revenuePerShare: data.revenuePerShare,
    targetMargin: data.targetMargin,
    inceptionGrowth: data.inceptionGrowth,
    breakEvenYear: data.breakEvenYear,
    currentPrice: data.currentPrice,
    sma200: data.sma200,
    dividendYield: data.dividendYield || 0,
    operatingMargin: data.operatingMargin ?? null,
    lifecycleStage: data.lifecycleStage,
    growthOverrides: {},
    decayMode: "ff",
    isFinancial: data.sector === "Financial Services"
  };
}

// src/lib/companyScorecard/lifecycle.ts
function lifecycleRevGrowth(revenueHistory) {
  if (revenueHistory.length < 2) return null;
  let rev0 = revenueHistory[0] || 0;
  if (revenueHistory.length >= 4) {
    let rev3 = revenueHistory[3];
    if (rev3 != null && rev3 > 0 && rev0 > 0)
      return (Math.pow(rev0 / rev3, 1 / 3) - 1) * 100;
  }
  let rev1 = revenueHistory[1] || 0;
  return rev1 > 0 ? (rev0 - rev1) / rev1 * 100 : null;
}
function classifyLifecycle(s) {
  let revGrowth = lifecycleRevGrowth(s.revenueHistory);
  if (revGrowth === null) return null;
  let isProfit = s.netIncome > 0, rev0 = s.revenueHistory[0] || 0, opMargin = rev0 > 0 ? s.operatingIncome / rev0 * 100 : 0, hasMaturity = (s.dividendYield ?? 0) > 0.5;
  return isProfit ? revGrowth < -5 ? "decline" : revGrowth < 0 ? opMargin > 15 && hasMaturity ? "mature_stable" : "decline" : revGrowth > 25 ? opMargin < 10 && !hasMaturity ? "young_growth" : "high_growth" : revGrowth > 15 ? "high_growth" : revGrowth > 5 ? "mature_growth" : "mature_stable" : revGrowth > 20 ? "young_growth" : revGrowth < -5 ? "decline" : hasMaturity ? revGrowth < 0 ? "decline" : "mature_stable" : s.operatingIncome > 0 ? revGrowth > 25 ? opMargin < 10 && !hasMaturity ? "young_growth" : "high_growth" : revGrowth > 15 ? "high_growth" : revGrowth > 5 ? "mature_growth" : "mature_stable" : "startup";
}

// src/lib/diceRoll/pacer.ts
var RequestPacer = class {
  tokens;
  last;
  capacity;
  perSecond;
  constructor(capacity, perSecond, now = Date.now()) {
    this.capacity = capacity, this.perSecond = perSecond, this.tokens = capacity, this.last = now;
  }
  refill(now) {
    this.tokens = Math.min(this.capacity, this.tokens + (now - this.last) / 1e3 * this.perSecond), this.last = now;
  }
  spend(requests, now = Date.now()) {
    this.refill(now), this.tokens -= requests;
  }
  /** Milliseconds until `requests` can be sent; 0 when they can go now. */
  waitFor(requests, now = Date.now()) {
    return this.refill(now), Math.max(0, Math.ceil((requests - this.tokens) / this.perSecond * 1e3));
  }
};

// src/lib/utils.ts
var f = (n, d = 2) => n == null || isNaN(n) ? "\u2014" : Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }), compactAmount = (n) => {
  let a = Math.abs(n);
  return a >= 1e12 ? `${(n / 1e12).toFixed(2)}T` : a >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : a >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : f(n);
};

// src/lib/currency.ts
var MINOR_UNITS = { GBp: "GBP", GBX: "GBP", ZAc: "ZAR", ZAX: "ZAR", ILA: "ILS", ILX: "ILS" };
function listingCurrency(profileCurrency, exchange) {
  let quoted = profileCurrency || EXCHANGE_CCY[exchange] || "USD", major = MINOR_UNITS[quoted];
  return major ? { code: major, priceUnit: 0.01 } : { code: quoted.toUpperCase(), priceUnit: 1 };
}
function fallbackRate(from, to) {
  let usd = (ccy) => ccy === "USD" ? 1 : FALLBACK_FX[`${ccy}USD`] ?? null, a = usd(from), b = usd(to);
  return a != null && b != null ? a / b : null;
}
var NOT_MONEY = /shares|shsout|year|ratio|analysts/i;
function convertStatements(rows, rates, defaultCurrency) {
  return Array.isArray(rows) ? rows.flatMap((row) => {
    let rate = rates[row.reportedCurrency || defaultCurrency];
    return rate == null ? [] : rate === 1 ? [row] : [Object.fromEntries(
      Object.entries(row).map(([k, v]) => [k, typeof v == "number" && !NOT_MONEY.test(k) ? v * rate : v])
    )];
  }) : [];
}
function currencySymbol(code) {
  try {
    let symbol = new Intl.NumberFormat("en-US", { style: "currency", currency: code }).formatToParts(0).find((p) => p.type === "currency")?.value ?? code;
    return /^[A-Z]{3}$/.test(symbol) ? `${symbol} ` : symbol;
  } catch {
    return `${code} `;
  }
}

// src/lib/tickerSearch/api.ts
var RateLimitError = class extends Error {
  retryAfter;
  constructor(retryAfter) {
    super("API rate limit reached. Try again later."), this.name = "RateLimitError", this.retryAfter = retryAfter;
  }
}, StockDataError = class extends Error {
};
function parseRetryAfter(res, body) {
  let header = res.headers.get("Retry-After");
  if (header) {
    let n = Number(header);
    if (Number.isFinite(n) && n > 0) return Math.ceil(n);
  }
  try {
    let json = JSON.parse(body);
    if (typeof json.retryAfter == "number" && json.retryAfter > 0) return Math.ceil(json.retryAfter);
  } catch {
  }
  return null;
}
var fmpPacer = new RequestPacer(80, 3), fmpTransport = (endpoint) => fetch(`/api/fmp/${endpoint}`);
function setFmpTransport(transport) {
  fmpTransport = transport;
}
async function fetchFMP(endpoint) {
  fmpPacer.spend(1);
  let res = await fmpTransport(endpoint);
  if (!res.ok) {
    let body = await res.text().catch(() => "(no body)");
    if (res.status === 401) throw new Error("Invalid API key.");
    if (res.status === 402) throw new Error("Market data for this stock isn't available here. US, London and Toronto listings are covered.");
    if (res.status === 429) throw new RateLimitError(parseRetryAfter(res, body));
    res.status === 404 ? console.warn(`[fetchFMP] 404 /${endpoint}`) : console.error(`[fetchFMP] FAIL ${res.status} /${endpoint}`, body);
    let ErrorType = [402, 403, 404].includes(res.status) ? StockDataError : Error;
    throw new ErrorType(`Unable to fetch market data (HTTP ${res.status}: ${endpoint.split("?")[0]}). Please try again.`);
  }
  return res.json();
}
function sanitizedNetIncome(y, fallbackShares) {
  let ni = y.netIncome ?? 0, sh = y.weightedAverageShsOutDil || y.weightedAverageShsOut || fallbackShares, reportedEps = y.epsDiluted ?? y.eps;
  if (reportedEps != null && sh > 0) {
    let derivedEps = sh > 0 ? ni / sh : 0, expectedNi = reportedEps * sh;
    if (Math.abs(derivedEps) < 1e-3 && Math.abs(reportedEps) < 1e-3) return ni;
    let ref = Math.max(Math.abs(derivedEps), Math.abs(reportedEps));
    if (ref > 0 && Math.abs(derivedEps - reportedEps) / ref > 0.5)
      return expectedNi;
  }
  return ni;
}
function deriveShares(mktCap, price, fmpSharesOut) {
  return mktCap > 0 && price > 0 ? mktCap / price : fmpSharesOut;
}
var DAY_MS = 1440 * 60 * 1e3, DIV_FREQ_MAP = {
  quarterly: 4,
  "semi-annual": 2,
  semiannual: 2,
  "bi-annual": 2,
  biannual: 2,
  monthly: 12,
  annual: 1,
  yearly: 1
};
function inferDivFreq(records) {
  if (records.length < 2) return 4;
  let dates = records.slice(0, 4).map((d) => new Date(d.date ?? "").getTime()).sort((a, b) => b - a), gaps = [];
  for (let i = 0; i < dates.length - 1; i++) gaps.push((dates[i] - dates[i + 1]) / (1e3 * 60 * 60 * 24));
  let avgGap = gaps.reduce((s, g) => s + g, 0) / gaps.length;
  return avgGap < 45 ? 12 : avgGap < 110 ? 4 : avgGap < 200 ? 2 : 1;
}
var dividendAmount = (d) => d.adjDividend || d.dividend || 0, isSpecial = (d) => /special/i.test(d.frequency ?? ""), labelledFreq = (d) => DIV_FREQ_MAP[(d.frequency || "").toLowerCase().replace(/[^a-z-]/g, "")], daysBetween = (from, to) => (new Date(to ?? "").getTime() - new Date(from ?? "").getTime()) / DAY_MS, paymentsPerYear = (payments) => labelledFreq(payments[0]) || (payments.length > 1 ? inferDivFreq(payments) : 1);
function dropOneOffs(payments) {
  let needed = paymentsPerYear(payments) === 2 ? 2 : 1;
  return payments.filter((p, i) => {
    let earlier = payments.slice(i + 1, i + 3);
    if (earlier.length < needed) return !0;
    let others = i > 0 ? [payments[i - 1], ...earlier] : earlier, yearly = (d) => dividendAmount(d) * (labelledFreq(d) ?? labelledFreq(p) ?? 1);
    return yearly(p) <= 3 * Math.max(...others.map(yearly));
  });
}
function annualDividend([latest, previous], freq) {
  return freq === 2 && previous != null && (labelledFreq(previous) ?? 2) === 2 && !(daysBetween(previous.date, latest.date) > 300) ? dividendAmount(latest) + dividendAmount(previous) : dividendAmount(latest) * freq;
}
function normDivYield(raw) {
  return !raw || raw <= 0 || raw > 25 ? 0 : raw < 1 ? raw * 100 : raw;
}
function resolveDividendYield(args) {
  let { divHistory, quote, profile, livePrice, epsScale, fxRate } = args, log = args.log ?? (() => {
  }), dividendYield = 0, divNote = "", paid = (Array.isArray(divHistory) ? divHistory : divHistory?.historical ?? []).filter((d) => dividendAmount(d) > 0), regular = paid.filter((d) => !isSpecial(d));
  if (regular.length > 0) {
    let current = dropOneOffs(regular), freq = paymentsPerYear(current), isOverdue = (last, by) => daysBetween(last, by) > 365 / freq * 1.5 + 30;
    if (isOverdue(regular[0].date, (args.now ?? /* @__PURE__ */ new Date()).toISOString()) || isOverdue(current[0].date, regular[0].date))
      return log(`  \u2026 No regular dividend since ${current[0].date} \u2014 treating it as stopped`), { dividendYield: 0, divNote: `No regular dividend since ${current[0].date}`, unavailable: !1 };
    if (regular.length > 1 && livePrice > 0) {
      let annual = annualDividend(current, freq);
      dividendYield = annual / livePrice * 100, divNote = `${annual.toFixed(4)} a year (${freq} payments) \xF7 ${livePrice.toFixed(2)}`, log(`  \u2713 Fwd div yield (dividends): ${dividendYield.toFixed(2)}%`);
    }
  }
  if (regular.length < 2 && regular.length < paid.length)
    return log("  \u2026 Only special dividends, or too few regular ones to go by"), { dividendYield: 0, divNote: "No regular dividend", unavailable: !1 };
  if (dividendYield === 0) {
    let y2 = normDivYield(quote.dividendYield);
    y2 > 0 && (dividendYield = y2, divNote = `quote.dividendYield = ${quote.dividendYield}`, log(`  \u2713 Fwd div yield (quote): ${dividendYield.toFixed(2)}%`));
  }
  let profileAnnualDiv = profile.lastDividend ?? profile.lastDiv ?? 0;
  return dividendYield === 0 && profileAnnualDiv > 0 && livePrice > 0 && (dividendYield = profileAnnualDiv / epsScale * fxRate / livePrice * 100, divNote = `lastDividend ${profileAnnualDiv.toFixed(4)} \xF7 ${epsScale} \xD7 ${fxRate.toFixed(4)} \xF7 $${livePrice.toFixed(2)}`, log(`  \u2713 Fwd div yield (profile lastDividend): ${dividendYield.toFixed(2)}%`)), dividendYield === 0 && profileAnnualDiv > 0 ? (log(`  \u26A0 Dividend present (lastDividend=${profileAnnualDiv}) but yield unresolved \u2014 marking unavailable`), { dividendYield: 0, divNote: "Dividend data unavailable", unavailable: !0 }) : (dividendYield === 0 && log("  \u2026 No dividend data \u2014 yield defaulting to 0.00%"), { dividendYield, divNote, unavailable: !1 });
}
var INCOME_LIMIT = 12, ESTIMATE_LIMIT = 8;
function fetchIncome(t) {
  return fetchFMP(`income-statement?symbol=${t}&limit=${INCOME_LIMIT}`);
}
function fetchEstimates(t) {
  return fetchFMP(`analyst-estimates?symbol=${t}&period=annual&limit=${ESTIMATE_LIMIT}`);
}
function unreportedEstimates(estimates, lastReportedYearEnd, now) {
  let time = (date) => new Date(date ?? "").getTime(), reported = time(lastReportedYearEnd), cutoff = Number.isNaN(reported) ? now.getTime() : Math.max(reported + 45 * DAY_MS, now.getTime() - 180 * DAY_MS);
  return estimates.filter((e) => time(e.date) > cutoff).sort((a, b) => time(a.date) - time(b.date));
}
var MAX_GROWTH = 100, holdGrowth = (rate) => Math.max(-MAX_GROWTH, Math.min(MAX_GROWTH, rate));
function forecastGrowth(next, prev) {
  return !next || !prev ? null : holdGrowth((next - prev) / Math.abs(prev) * 100);
}
function forecastGrowths(current, next, after) {
  if (next && after && (next < 0 || after < 0)) {
    let rate = after > 0 ? holdGrowth((Math.sqrt(after / current) - 1) * 100) : -100;
    return [rate, rate];
  }
  return [forecastGrowth(next, current), forecastGrowth(after, next)];
}
function yearlyForecastGrowth(current, next, after) {
  let end = after || next;
  return current < 0 || end < 0 ? { rate: null, loss: !0 } : !current || !end ? { rate: null, loss: !1 } : { rate: holdGrowth((Math.pow(end / current, after ? 1 / 2 : 1) - 1) * 100), loss: !1 };
}
var _fxCache = /* @__PURE__ */ new Map();
async function fetchPair(from, to) {
  let rate = (await fetchFMP(`quote?symbol=${from}${to}`).catch((e) => {
    if (e instanceof RateLimitError) throw e;
    return [];
  }))?.[0]?.price;
  return rate != null && rate > 0 ? rate : null;
}
async function fetchFxRate(from, to) {
  let key = `${from}${to}`, cached = _fxCache.get(key);
  if (cached) return { rate: cached, live: !0 };
  let rate = await fetchPair(from, to);
  if (rate == null && from !== "USD" && to !== "USD") {
    let [a, b] = await Promise.all([fetchPair(from, "USD"), fetchPair("USD", to)]);
    rate = a != null && b != null ? a * b : null;
  }
  if (rate != null)
    return _fxCache.set(key, rate), { rate, live: !0 };
  let approx = fallbackRate(from, to);
  return approx != null ? { rate: approx, live: !1 } : null;
}
async function lookupTicker(ticker, log, { paybackOnly = !1, earnings } = {}) {
  let t = ticker.trim().toUpperCase();
  if (!/^[A-Z0-9$.-]{1,10}$/.test(t))
    throw new StockDataError("Invalid ticker symbol. Use letters, numbers, $, ., or - only (max 10 characters).");
  log(`Fetching data for ${t} from FMP endpoints...`);
  let [profile, quote, rawBalanceSheet, rawIncome, rawEstimates, divHistory, rawCashFlows, histData] = await Promise.all([
    // 1) Company Profile
    fetchFMP(`profile?symbol=${t}`).then((d) => (log("  \u2713 /profile \u2014 company info, market cap"), d)),
    // 2) Real-time Quote
    fetchFMP(`quote?symbol=${t}`).then((d) => (log("  \u2713 /quote \u2014 price, TTM EPS, shares, 200-SMA, dividendYield"), d)),
    // 3) Balance Sheet (6 years — 2 used for Piotroski, up to 5 for metric history)
    fetchFMP(`balance-sheet-statement?symbol=${t}&limit=6`).then((d) => (log("  \u2713 /balance-sheet-statement \u2014 debt, cash (6 yrs)"), d)),
    // 4) Income Statement (12 years — need 11 data points for true 10-year CAGR)
    (earnings ? Promise.resolve(earnings.income) : fetchIncome(t)).then((d) => (log("  \u2713 /income-statement \u2014 revenue, net income (12 yrs)"), d)),
    // 5) Analyst Estimates — swallow free-plan 404s, but let RateLimitError
    //    propagate so rollDice can classify the failure correctly.
    (earnings ? Promise.resolve(earnings.estimates) : fetchEstimates(t)).then((d) => (log("  \u2713 /analyst-estimates \u2014 forward EPS & revenue est."), d)).catch((e) => {
      if (e instanceof RateLimitError) throw e;
      return log("  \u26A0 /analyst-estimates \u2014 not available (free plan)"), [];
    }),
    // 6) Dividend history — authoritative source for forward dividend yield.
    //    Non-fatal: swallow errors so a missing/free-plan dividend feed can't
    //    fail the whole lookup (yield then falls back to profile.lastDividend).
    fetchFMP(`dividends?symbol=${t}&limit=8`).then((d) => (log("  \u2713 /dividends \u2014 dividend history for forward yield"), d)).catch((e) => {
      if (e instanceof RateLimitError || earnings && !(e instanceof StockDataError)) throw e;
      return log("  \u26A0 /dividends \u2014 not available"), [];
    }),
    // 7) Cash Flow Statement (12 years — matches income statement window)
    paybackOnly ? Promise.resolve([]) : fetchFMP(`cash-flow-statement?symbol=${t}&limit=12`).then((d) => (log("  \u2713 /cash-flow-statement \u2014 operating/investing/financing flows"), d)).catch((e) => {
      if (e instanceof RateLimitError) throw e;
      return log("  \u26A0 /cash-flow-statement \u2014 not available"), [];
    }),
    // 8) Historical price (monthly-sampled, last 5 years). Uses /api/historical-price
    //    (a separate proxy route), so 429s come back as r.status — surface them as
    //    RateLimitError to match the FMP path's classification.
    paybackOnly ? Promise.resolve({ priceHistory: [] }) : fetch(`/api/historical-price?symbol=${t}`).then((r) => {
      if (r.status === 429) throw new RateLimitError(null);
      return r.ok ? r.json() : { priceHistory: [] };
    }).then((d) => (log("  \u2713 /historical-price \u2014 monthly price history for graph"), d)).catch((e) => {
      if (e instanceof RateLimitError) throw e;
      return log("  \u26A0 /historical-price \u2014 not available"), { priceHistory: [] };
    })
  ]);
  if (!profile?.[0] || !quote?.[0]) throw new StockDataError("Ticker not found or API limit reached.");
  let p = profile[0], q = quote[0], rawBs = rawBalanceSheet?.[0] ?? {}, exchange = (p.exchangeShortName || p.exchange || "").toUpperCase(), { code: priceCurrency, priceUnit } = listingCurrency(p.currency, exchange), price = (q.price || p.price || 0) * priceUnit, sma200 = (q.priceAvg200 || 0) * priceUnit, reportedShares = q.sharesOutstanding || rawIncome?.[0]?.weightedAverageShsOut || 0, mktCapVal = p.mktCap || p.marketCap || q.marketCap || price * reportedShares, symbol = currencySymbol(priceCurrency), fB = (n) => `${symbol}${compactAmount(n)}`, reported = rawIncome?.[0]?.reportedCurrency || rawBs.reportedCurrency, financialsCurrency = reported || ADR_FINANCIALS_CCY[t] || priceCurrency, homeCcy = p.country ? COUNTRY_CCY[p.country] : void 0;
  if (!reported && !ADR_FINANCIALS_CCY[t] && homeCcy && homeCcy !== priceCurrency && mktCapVal > 0) {
    let rawDebt = rawBs.totalDebt || rawBs.longTermDebt || 0, rawCash = rawBs.cashAndShortTermInvestments || rawBs.cashAndCashEquivalents || 0;
    (rawDebt > mktCapVal * 50 || rawCash > mktCapVal * 50) && (log(`  \u26A0 Accounts look like ${homeCcy}, not ${priceCurrency} \u2014 converting`), financialsCurrency = homeCcy);
  }
  let isConverted = !1, currencyNote = "", currencyMismatchWarning = "", fxRates = {};
  if (financialsCurrency !== priceCurrency) {
    let fx = await fetchFxRate(financialsCurrency, priceCurrency);
    fx ? (fxRates[financialsCurrency] = fx.rate, isConverted = !0, currencyNote = `Accounts converted from ${financialsCurrency} to ${priceCurrency} at ${fx.rate.toPrecision(4)}${fx.live ? "" : " (approximate rate)"}`, log(`  \u2713 ${currencyNote}`)) : (currencyMismatchWarning = `This company reports in ${financialsCurrency} but trades in ${priceCurrency}, and no exchange rate was available. The figures below are not converted.`, log(`  \u26A0 ${currencyMismatchWarning}`));
  }
  fxRates[financialsCurrency] ??= 1, fxRates[priceCurrency] ??= 1;
  let olderCurrencies = new Set(
    [rawIncome, rawBalanceSheet, rawCashFlows].flatMap((rows) => (Array.isArray(rows) ? rows : []).map((row) => row.reportedCurrency))
  );
  for (let ccy of olderCurrencies) {
    if (!ccy || fxRates[ccy] != null) continue;
    let fx = await fetchFxRate(ccy, priceCurrency);
    fx ? fxRates[ccy] = fx.rate : log(`  \u26A0 No exchange rate for ${ccy} \u2014 leaving out the years reported in it`);
  }
  let inc = convertStatements(rawIncome, fxRates, financialsCurrency), balanceSheet = convertStatements(rawBalanceSheet, fxRates, financialsCurrency), cashFlows = convertStatements(rawCashFlows, fxRates, financialsCurrency), estimates = convertStatements(rawEstimates, fxRates, financialsCurrency), bs = balanceSheet[0] ?? {}, sharesOut = reportedShares || 1, totalDebt = bs.totalDebt || bs.longTermDebt || 0, totalCash = bs.cashAndShortTermInvestments || bs.cashAndCashEquivalents || 0, adrShares = deriveShares(mktCapVal, price, sharesOut), rawNetIncome = inc[0] ? sanitizedNetIncome(inc[0], sharesOut) : 0, ttmEPS = adrShares > 0 ? rawNetIncome / adrShares : 0, futureEst = unreportedEstimates(estimates, rawIncome?.[0]?.date, /* @__PURE__ */ new Date()), estFwd = futureEst[0] ?? null, estFwd2 = futureEst[1] ?? null, estFwd3 = futureEst[2] ?? null, epsOf = (e) => e?.epsAvg || 0, epsOfBear = (e) => e?.epsLow || 0, epsOfBull = (e) => e?.epsHigh || 0, forwardEPS = (estFwd ? epsOf(estFwd) : 0) || (ttmEPS > 0 ? ttmEPS * 1.1 : 0), latestRevenue = inc[0]?.revenue || 0, revenuePerShare = adrShares > 0 ? latestRevenue / adrShares : 0, epsHistory = inc.map((y) => {
    let ni = sanitizedNetIncome(y, sharesOut), sh = y.weightedAverageShsOutDil || y.weightedAverageShsOut || sharesOut;
    return sh > 0 ? ni / sh : 0;
  }), epsGrowthRates = [], epsGrowthHistory = [];
  for (let i = 0; i < epsHistory.length - 1; i++) {
    let cur = epsHistory[i], prev = epsHistory[i + 1];
    if (prev !== 0) {
      let gr = (cur - prev) / Math.abs(prev);
      if (isFinite(gr)) {
        let yr = inc[i]?.calendarYear ?? inc[i]?.fiscalYear ?? (inc[i]?.date ? new Date(inc[i].date).getFullYear() : null);
        epsGrowthHistory.push({ year: yr != null ? String(yr) : `Y${i}`, growth: gr }), epsGrowthRates.push(Math.max(-1, Math.min(1, gr)));
      }
    }
  }
  let sortedGrVals = [...epsGrowthRates].sort((a, b) => a - b), grMid = Math.floor(sortedGrVals.length / 2), grMedian = sortedGrVals.length === 0 ? null : sortedGrVals.length % 2 !== 0 ? sortedGrVals[grMid] : (sortedGrVals[grMid - 1] + sortedGrVals[grMid]) / 2, fallbackHistGrowth = grMedian != null ? grMedian * 100 : 10, growthCAGR = (end, begin, n) => n <= 0 || end <= 0 || begin <= 0 ? null : (Math.pow(end / begin, 1 / n) - 1) * 100, CAGR_CAP = MAX_GROWTH, anchoredCAGR = (targetIdx) => {
    let end = epsHistory[0];
    if (end <= 0) return null;
    let fullRate = growthCAGR(end, epsHistory[targetIdx], targetIdx);
    if (fullRate !== null && Math.abs(fullRate) <= CAGR_CAP)
      return { rate: fullRate, span: targetIdx };
    for (let i = targetIdx - 1; i >= 2; i--) {
      let rate = growthCAGR(end, epsHistory[i], i);
      if (rate !== null && Math.abs(rate) <= CAGR_CAP)
        return { rate, span: i };
    }
    return null;
  }, winsorizedMedianGrowth = (maxIdx) => {
    let rates = [];
    for (let i = 0; i < maxIdx && i < epsHistory.length - 1; i++) {
      let cur = epsHistory[i], prev = epsHistory[i + 1];
      if (prev !== 0) {
        let gr = (cur - prev) / Math.abs(prev);
        isFinite(gr) && rates.push(Math.max(-1, Math.min(1, gr)));
      }
    }
    if (rates.length === 0) return fallbackHistGrowth;
    rates.sort((a, b) => a - b);
    let mid = Math.floor(rates.length / 2);
    return (rates.length % 2 !== 0 ? rates[mid] : (rates[mid - 1] + rates[mid]) / 2) * 100;
  }, avgHistGrowth = fallbackHistGrowth, maxIdx10 = epsHistory.length - 1;
  if (maxIdx10 >= 1) {
    let anchored = anchoredCAGR(maxIdx10);
    anchored ? avgHistGrowth = anchored.rate : avgHistGrowth = winsorizedMedianGrowth(maxIdx10);
  }
  let avgHistGrowth5yr = avgHistGrowth, maxIdx5 = Math.min(epsHistory.length - 1, 5);
  if (maxIdx5 >= 1 && maxIdx5 !== maxIdx10) {
    let anchored = anchoredCAGR(maxIdx5);
    anchored ? avgHistGrowth5yr = anchored.rate : avgHistGrowth5yr = winsorizedMedianGrowth(maxIdx5);
  }
  let epsT = epsOf(estFwd), epsTp1 = epsOf(estFwd2), epsTp2 = epsOf(estFwd3), analystGrowth = avgHistGrowth * 0.8, fwdGrowthSource = "past", [estimatedG1, fwdGrowthY2] = epsT > 0 ? forecastGrowths(epsT, epsTp1, epsTp2) : [null, null];
  if (estimatedG1 != null)
    analystGrowth = estimatedG1, fwdGrowthSource = "earnings";
  else {
    let estRev = estFwd?.revenueAvg || 0, estRev2 = estFwd2?.revenueAvg || 0;
    estRev2 > 0 && estRev > 0 ? (analystGrowth = holdGrowth((estRev2 / estRev - 1) * 100), fwdGrowthSource = "revenue") : estRev > 0 && latestRevenue > 0 && (analystGrowth = holdGrowth((estRev - latestRevenue) / latestRevenue * 100), fwdGrowthSource = "revenue");
  }
  let fwdGrowthY1 = analystGrowth, { rate: fwdCAGRValue, loss: fwdLoss } = yearlyForecastGrowth(epsT, epsTp1, epsTp2), fwdGrowthY1Bear = null, fwdGrowthY2Bear = null, fwdGrowthY1Bull = null, fwdGrowthY2Bull = null, epsTp1Bear = epsOfBear(estFwd2), epsTp2Bear = epsOfBear(estFwd3), epsTp1Bull = epsOfBull(estFwd2), epsTp2Bull = epsOfBull(estFwd3);
  epsT > 0 && ([fwdGrowthY1Bear, fwdGrowthY2Bear] = forecastGrowths(epsT, epsTp1Bear, epsTp2Bear), [fwdGrowthY1Bull, fwdGrowthY2Bull] = forecastGrowths(epsT, epsTp1Bull, epsTp2Bull));
  let { rate: fwdCAGRBear, loss: fwdLossBear } = yearlyForecastGrowth(epsT, epsTp1Bear, epsTp2Bear), { rate: fwdCAGRBull, loss: fwdLossBull } = yearlyForecastGrowth(epsT, epsTp1Bull, epsTp2Bull), inceptionGrowth = 30;
  if (inc.length >= 3) {
    let oldest = inc[inc.length - 1]?.revenue, newest = inc[0]?.revenue;
    oldest != null && oldest > 0 && newest != null && newest > 0 && (inceptionGrowth = (Math.pow(newest / oldest, 1 / (inc.length - 1)) - 1) * 100);
  }
  let { dividendYield, divNote } = resolveDividendYield({
    divHistory,
    quote: q,
    profile: p,
    livePrice: q.price || p.price || 0,
    epsScale: 1,
    fxRate: 1,
    log
  }), blendedGrowth = fallbackHistGrowth, peterLynchRatio = ttmEPS > 0 && blendedGrowth > 0 ? price / ttmEPS / blendedGrowth : null, bs0 = bs, bs1 = balanceSheet[1] ?? {}, piotroski = null, ta0 = bs0.totalAssets || 0, ta1 = bs1.totalAssets || 0, inc0 = inc[0] ?? {}, inc1 = inc[1] ?? {}, cf0 = cashFlows[0] ?? {};
  if (ta0 > 0) {
    let fs = 0, roa0 = (inc0.netIncome || 0) / ta0, roa1 = ta1 > 0 ? (inc1.netIncome || 0) / ta1 : null, cfo0 = cf0.operatingCashFlow || cf0.netCashProvidedByOperatingActivities || 0;
    roa0 > 0 && fs++, cfo0 > 0 && fs++, roa1 !== null && roa0 > roa1 && fs++, cfo0 / ta0 > roa0 && fs++;
    let ltd0 = bs0.longTermDebt || 0, ltd1 = bs1.longTermDebt || 0, ltdR0 = ta0 > 0 ? ltd0 / ta0 : 0, ltdR1 = ta1 > 0 ? ltd1 / ta1 : null, tcl0 = bs0.totalCurrentLiabilities || 0, tcl1 = bs1.totalCurrentLiabilities || 0, tca0 = bs0.totalCurrentAssets || 0, tca1 = bs1.totalCurrentAssets || 0, cr0 = tcl0 > 0 ? tca0 / tcl0 : 0, cr1 = tcl1 > 0 ? tca1 / tcl1 : null, sh0 = inc0.weightedAverageShsOut || inc0.weightedAverageShsOutDil || sharesOut, sh1 = inc1.weightedAverageShsOut || inc1.weightedAverageShsOutDil || 0;
    ltdR1 !== null && ltdR0 < ltdR1 && fs++, cr1 !== null && cr0 > cr1 && fs++, sh1 > 0 && sh0 <= sh1 * 1.02 && fs++;
    let gm0 = (inc0.revenue || 0) > 0 ? (inc0.grossProfit || 0) / inc0.revenue : 0, gm1 = (inc1.revenue || 0) > 0 ? (inc1.grossProfit || 0) / inc1.revenue : null, at0 = ta0 > 0 ? (inc0.revenue || 0) / ta0 : 0, at1 = ta1 > 0 ? (inc1.revenue || 0) / ta1 : null;
    gm1 !== null && gm0 > gm1 && fs++, at1 !== null && at0 > at1 && fs++, piotroski = fs;
  }
  let equity_fx = bs0.totalStockholdersEquity || 0, beta_val = p.beta ?? null, tcl0_r = bs0.totalCurrentLiabilities || 0, tca0_r = bs0.totalCurrentAssets || 0, currentRatio = tcl0_r > 0 ? tca0_r / tcl0_r : null, debtToEquity = equity_fx > 0 ? totalDebt / equity_fx : null, netIncomeForRatios = inc[0] ? sanitizedNetIncome(inc[0], sharesOut) : 0, returnOnEquity = equity_fx > 0 ? netIncomeForRatios / equity_fx : null, returnOnAssets = ta0 > 0 ? netIncomeForRatios / ta0 : null, grossMargin = latestRevenue > 0 ? (inc[0]?.grossProfit || 0) / latestRevenue : null, profitMargin = latestRevenue > 0 ? netIncomeForRatios / latestRevenue : null, bookValuePerShare = adrShares > 0 ? equity_fx / adrShares : null, peRatio = ttmEPS > 0 ? price / ttmEPS : null, pbRatio = bookValuePerShare != null && bookValuePerShare > 0 ? price / bookValuePerShare : null, fcf0_val = cashFlows[0], freeCashFlowPerShare = adrShares > 0 && fcf0_val?.freeCashFlow != null ? fcf0_val.freeCashFlow / adrShares : null, netIncome = inc[0] ? sanitizedNetIncome(inc[0], sharesOut) : 0, netMargin = latestRevenue > 0 ? netIncome / latestRevenue * 100 : 0, targetMargin = netMargin > 0 ? Math.min(netMargin * 1.2, 40) : 15, breakEvenYear = netIncome > 0 ? 0 : 2;
  log(""), log(`\u2713 ${p.companyName} \u2014 ${p.sector} / ${p.industry}`), isConverted && log(`  ${currencyNote}`), log(`  Market Cap: ${fB(mktCapVal)}  |  Debt: ${fB(totalDebt)}  |  Cash: ${fB(totalCash)}`), log(`  Shares: ${(adrShares / 1e9).toFixed(3)}B  |  TTM EPS: ${symbol}${f(ttmEPS)}  |  Fwd EPS: ${symbol}${forwardEPS.toFixed(2)}`), log(`  Hist Growth: ${avgHistGrowth.toFixed(1)}%  |  Analyst Growth: ${analystGrowth.toFixed(1)}%  |  Fwd Div Yield: ${dividendYield.toFixed(2)}%`), log(`  Price: ${symbol}${f(price)}  |  200-SMA: ${sma200 ? symbol + f(sma200) : "N/A"}`);
  let operatingIncomeVal = inc[0]?.operatingIncome || 0, operatingMargin = latestRevenue > 0 ? operatingIncomeVal / latestRevenue * 100 : null, lifecycleStage = classifyLifecycle({
    revenueHistory: inc.map((y) => y.revenue || 0),
    netIncome: inc[0] ? sanitizedNetIncome(inc[0], sharesOut) : 0,
    operatingIncome: operatingIncomeVal,
    dividendYield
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
    priceHistory: (histData.priceHistory ?? []).map((pt) => ({ ...pt, close: pt.close * priceUnit })),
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
    freeCashFlowPerShare
  };
}

// src/mcp/engine.ts
function lifecycleFromRates(d) {
  if (d.revenueGrowth == null || d.operatingMargin == null) return null;
  let revenue = 100 + d.revenueGrowth;
  return classifyLifecycle({
    revenueHistory: [revenue, 100],
    netIncome: d.ttmEPS,
    operatingIncome: revenue * d.operatingMargin / 100,
    dividendYield: d.dividendYield
  });
}
async function analyzeStock(ticker, apiKey) {
  setFmpTransport(async (endpoint) => {
    let res = await fetch(`${FMP}/${endpoint}&apikey=${encodeURIComponent(apiKey)}`);
    if (res.status === 402) throw new StockDataError("Your FMP plan doesn't include the data needed for this stock.");
    return res;
  });
  let data = await lookupTicker(ticker, () => {
  }, { paybackOnly: !0 });
  return { data, result: calcTUP(toInputState(data), "standard") };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  VERDICT,
  analyzeStock,
  calcTUP,
  compactAmount,
  currencySymbol,
  lifecycleFromRates,
  toInputState
});
