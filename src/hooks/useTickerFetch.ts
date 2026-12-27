import { useState, useEffect, useRef } from "react";

import { calcTUP } from "../lib/verdictCard/calcTUP.ts";
import { lookupTicker, lookupTickerForScreen, fetchFilteredPool, fmpPacer, RateLimitError, StockDataError } from "../lib/tickerSearch/api.ts";
import {
  BATCH_SIZE, MAX_CHECKS, BATCH_REQUESTS, BATCH_DELAY_MS, SCREEN_TIMEOUT_MS, FULL_TIMEOUT_MS,
} from "./diceRoll.constants.ts";
import { DiceMemory } from "../lib/diceRoll/memory.ts";
import { rollForStock } from "../lib/diceRoll/roll.ts";
import { matchesTupRange } from "../lib/diceRoll/ranges.ts";
import { suggestBroaderFilters } from "../lib/diceRoll/suggestions.ts";
import { fetchInsiderTrading } from "../lib/insiderTrading/fetch.ts";
import type { InputState, GrowthScenario, RollFilters, HistoricalPricePoint, TickerData } from "../lib/types.ts";
import * as dev from "../lib/devData.ts";
import { computeGuruData } from "../lib/guruRadar/computeGuruData.ts";
import { logSearch } from "../lib/api/searchHistory.ts";
import type { GuruRadarData } from "../lib/guruRadar/types.ts";

import type { ValuationState, ScorecardState, UseTickerFetchReturn, DiceStatusState } from "./useTickerFetch.types.ts";

// ─── Constants & helpers ──────────────────────────────────────────────────────

const DICE_PHRASES = ["Rolling...", "Scanning...", "Searching...", "Thinking...", "Casting...", "Praying..."];

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms);
    promise.then(
      val => { clearTimeout(timer); resolve(val); },
      err => { clearTimeout(timer); reject(err); },
    );
  });
}

function toInputState(data: TickerData): InputState {
  return {
    marketCap: data.marketCap, debt: data.debt, cash: data.cash, shares: data.shares,
    ttmEPS: data.ttmEPS, forwardEPS: data.forwardEPS,
    historicalGrowth: data.historicalGrowth5yr, analystGrowth: data.analystGrowth,
    fwdGrowthY1: data.fwdGrowthY1, fwdGrowthY2: data.fwdGrowthY2, fwdCAGR: data.fwdCAGR,
    revenuePerShare: data.revenuePerShare, targetMargin: data.targetMargin,
    inceptionGrowth: data.inceptionGrowth, breakEvenYear: data.breakEvenYear,
    currentPrice: data.currentPrice, sma200: data.sma200,
    dividendYield: data.dividendYield || 0, operatingMargin: data.operatingMargin ?? null,
    lifecycleStage: data.lifecycleStage, growthOverrides: {}, decayMode: "ff",
  };
}

function paybackOf(data: TickerData): number | null {
  return calcTUP(toInputState(data), "standard")?.payback ?? null;
}

const RECENT_ROLLS = 5;

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useTickerFetch(): UseTickerFetchReturn {
  // Search / loading
  const [ticker, setTicker] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retryAfter, setRetryAfter] = useState<number | null>(null);
  const [fetchLog, setFetchLog] = useState<string[]>([]);

  // Dice roll
  const [rollingDice, setRollingDice] = useState(false);
  const rollIdRef = useRef(0); // bumping it cancels the roll in progress
  const [diceMemory] = useState(() => new DiceMemory());
  const [diceStatus, setDiceStatus] = useState<DiceStatusState | null>(null);
  const [dicePhrase, setDicePhrase] = useState(DICE_PHRASES[0]);

  // Dice filters
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [rollFilters, setActiveFilters] = useState<RollFilters>({ marketCap: [], sector: "", exchange: [], indexEtf: "", tupRange: [] });
  const hasActiveFilters = rollFilters.marketCap.length > 0 || rollFilters.sector !== "" || rollFilters.exchange.length > 0 || rollFilters.indexEtf !== "" || rollFilters.tupRange.length > 0;

  // Company data
  const [company, setCompany] = useState("");
  const [meta, setMeta] = useState<{ sector: string; industry: string }>({ sector: "", industry: "" });
  const [currency, setCurrency] = useState("USD");
  const [fxRates, setFxRates] = useState<Record<string, number>>({});
  const [isConverted, setIsConverted] = useState(false);
  const [currencyNote, setCurrencyNote] = useState("");
  const [currencyMismatchWarning, setCurrencyMismatchWarning] = useState("");
  const [valuation, setValuation] = useState<ValuationState>({ insiderTrading: null, insiderTradingLoading: false, insiderTradingFetchedAt: 0 });
  const [scorecard, setScorecard] = useState<ScorecardState>({ cashFlows: [], incomeHistory: [], balanceSheetHistory: [], epsGrowthHistory: [], description: "" });

  const [hasSearched, setHasSearched] = useState(false);
  const [priceHistory, setPriceHistory] = useState<HistoricalPricePoint[]>([]);
  const [guruData, setGuruData] = useState<GuruRadarData | null>(null);

  // Calculator inputs
  const [inp, setInp] = useState<InputState>({
    marketCap: 0, debt: 0, cash: 0, shares: 1,
    ttmEPS: 0, forwardEPS: 0, historicalGrowth: 10, analystGrowth: 10, fwdGrowthY1: 10, fwdGrowthY2: null, fwdCAGR: null,
    revenuePerShare: 0, targetMargin: 15, inceptionGrowth: 30, breakEvenYear: 2,
    currentPrice: 0, sma200: 0, dividendYield: 0, operatingMargin: null, lifecycleStage: null, growthOverrides: {}, decayMode: "ff",
  });

  // Target prices & growth
  const [strongBuyPrice, setStrongBuyPrice] = useState<number | null>(null);
  const [buyPrice, setBuyPrice] = useState<number | null>(null);
  const [growthPeriod, setGrowthPeriod] = useState<"5yr" | "10yr">("5yr");
  const [growthValues, setGrowthValues] = useState<{ g5: number; g10: number }>({ g5: 10, g10: 10 });
  const [growthYears, setGrowthYears] = useState<{ short: number; long: number }>({ short: 5, long: 10 });

  // Growth scenarios
  const [growthScenario, setGrowthScenario] = useState<GrowthScenario>("base");
  const [scenarioValues, setScenarioValues] = useState<Record<GrowthScenario, { y1: number; y2: number | null; cagr: number | null }>>({
    bear: { y1: 0, y2: null, cagr: null },
    base: { y1: 0, y2: null, cagr: null },
    bull: { y1: 0, y2: null, cagr: null },
  });
  const hasScenarioData = scenarioValues.bear.y1 !== 0 || scenarioValues.bull.y1 !== 0;

  // URL overrides (consumed once on first fetch after mount)
  const urlOverridesRef = useRef<{ hg: number | null; gp: "10yr" | null } | null>(null);

  // ─── Dice phrase rotation ─────────────────────────────────────────────────

  useEffect(() => {
    if (!rollingDice) return;
    let i = 0;
    const id = setInterval(() => { i = (i + 1) % DICE_PHRASES.length; setDicePhrase(DICE_PHRASES[i]); }, 800);
    return () => clearInterval(id);
  }, [rollingDice]);

  // ─── Actions ──────────────────────────────────────────────────────────────

  const cancelDice = () => {
    rollIdRef.current++;
    setRollingDice(false);
    setDiceStatus(null);
  };

  const setRollFilters = (filters: RollFilters) => {
    setActiveFilters(filters);
    cancelDice(); // a roll or advice for the previous filters no longer applies
  };

  const clearResults = () => {
    setError(""); setRetryAfter(null); setFetchLog([]); setIsConverted(false); setCurrencyNote(""); setCurrencyMismatchWarning(""); setValuation({ insiderTrading: null, insiderTradingLoading: false, insiderTradingFetchedAt: 0 }); setScorecard({ cashFlows: [], incomeHistory: [], balanceSheetHistory: [], epsGrowthHistory: [], description: "" }); setStrongBuyPrice(null); setBuyPrice(null); setGuruData(null); setHasSearched(true);
    window.scrollTo(0, 0);
  };

  /** Puts a looked-up stock on screen and returns its payback. */
  const showTicker = (t: string, data: TickerData): number | null => {
    fmpPacer.spend(2); // search log and insider trades count towards the same server limit
    logSearch(t).catch(() => {});

    setGuruData(computeGuruData(data));
    setCompany(data.companyName);
    setMeta({ sector: data.sector, industry: data.industry });
    setCurrency(data.currency);
    setFxRates(data.fxRates);
    setIsConverted(data.isConverted || false);
    setCurrencyNote(data.currencyNote || "");
    setCurrencyMismatchWarning(data.currencyMismatchWarning || "");
    // Fire insider trading fetch asynchronously (non-blocking)
    setValuation(prev => ({ ...prev, insiderTradingLoading: true }));
    fetchInsiderTrading(t).then(it => {
      setValuation(prev => ({ ...prev, insiderTrading: it, insiderTradingLoading: false, insiderTradingFetchedAt: Date.now() }));
    });
    setScorecard({ cashFlows: data.cashFlowHistory, incomeHistory: data.incomeHistory, balanceSheetHistory: data.balanceSheetHistory, epsGrowthHistory: data.epsGrowthHistory, description: data.description });
    setPriceHistory(data.priceHistory ?? []);

    setGrowthValues({ g5: data.historicalGrowth5yr, g10: data.historicalGrowth });
    setGrowthYears({ short: data.epsYearsShort, long: data.epsYearsLong });
    setGrowthScenario("base");
    setScenarioValues({
      bear: { y1: data.fwdGrowthY1Bear ?? 0, y2: data.fwdGrowthY2Bear, cagr: data.fwdCAGRBear },
      base: { y1: data.fwdGrowthY1, y2: data.fwdGrowthY2, cagr: data.fwdCAGR },
      bull: { y1: data.fwdGrowthY1Bull ?? 0, y2: data.fwdGrowthY2Bull, cagr: data.fwdCAGRBull },
    });
    let finalGrowthPeriod: "5yr" | "10yr" = "5yr";
    const origInp = toInputState(data);
    let finalInp = origInp;
    const overrides = urlOverridesRef.current;
    if (overrides) {
      if (overrides.gp === "10yr" && data.epsYearsLong > data.epsYearsShort) {
        finalGrowthPeriod = "10yr";
        finalInp = { ...finalInp, historicalGrowth: data.historicalGrowth };
      }
      if (overrides.hg !== null) finalInp = { ...finalInp, historicalGrowth: overrides.hg };
      urlOverridesRef.current = null;
    }
    setGrowthPeriod(finalGrowthPeriod);
    setInp(finalInp);

    // Compute target prices from calcTUP rows (consistent with VDR + Y1/Y2 growth)
    const origResult = calcTUP(origInp, "standard");
    if (origResult && origResult.epsBase > 0 && origResult.gr > 0 && origResult.rows.length >= 10) {
      const netDebt = (data.debt - data.cash) / data.shares;
      const sb = origResult.rows[6].cum - netDebt;
      const bp = origResult.rows[9].cum - netDebt;
      setStrongBuyPrice(sb > 0 ? sb : null);
      setBuyPrice(bp > 0 ? bp : null);
    }
    return origResult?.payback ?? null;
  };

  const doFetch = async (tickerOverride?: string): Promise<number | null> => {
    const t = (tickerOverride || ticker).trim().toUpperCase();
    if (!t) { setError("Enter a ticker symbol."); return null; }
    cancelDice(); // a manual search replaces any roll in progress
    let paybackResult: number | null = null;
    setLoading(true);
    clearResults();

    const log = (msg: string) => setFetchLog(p => [...p, msg]);
    try {
      paybackResult = showTicker(t, await lookupTicker(t, log));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      log(`✕ Error: ${msg}`);
      if (e instanceof RateLimitError) setRetryAfter(e.retryAfter);
      setError(msg);
      setCompany(""); // don't leave the previous stock's figures under this ticker
    }
    setLoading(false);
    return paybackResult;
  };

  const rollDice = async (filters: RollFilters = rollFilters) => {
    const rollId = ++rollIdRef.current;
    const isCancelled = () => rollId !== rollIdRef.current;
    setRollingDice(true);
    setError("");
    setRetryAfter(null);
    setDiceStatus({ kind: "rolling", stats: null });

    const showRateLimit = (seconds: number | null) => {
      setRetryAfter(seconds);
      setError("API rate limit reached. Roll again in a moment to pick up where you left off.");
    };

    try {
      const pool = await fetchFilteredPool(filters);
      if (isCancelled()) return;

      const outcome = await rollForStock({
        pool,
        ranges: filters.tupRange,
        memory: diceMemory,
        screen: async t => {
          const data = await withTimeout(lookupTickerForScreen(t), SCREEN_TIMEOUT_MS);
          return data && paybackOf(data);
        },
        load: async t => {
          const data = await withTimeout(lookupTicker(t, () => {}), FULL_TIMEOUT_MS);
          return { payback: paybackOf(data), data };
        },
        rateLimitOf: err => err instanceof RateLimitError ? { retryAfter: err.retryAfter } : undefined,
        isStockError: err => err instanceof StockDataError,
        isCancelled,
        onProgress: stats => { if (!isCancelled()) setDiceStatus({ kind: "rolling", stats }); },
        maxChecks: MAX_CHECKS,
        batchSize: BATCH_SIZE,
        batchDelay: () => Math.max(BATCH_DELAY_MS, fmpPacer.waitFor(BATCH_REQUESTS)),
      });
      diceMemory.save();
      if (isCancelled()) return;
      const { stats } = outcome;

      switch (outcome.kind) {
        case "match":
          setTicker(outcome.ticker);
          setIsFilterOpen(false);
          clearResults();
          showTicker(outcome.ticker, outcome.data);
          setDiceStatus({ kind: "match", recent: diceMemory.recentSeen(RECENT_ROLLS) });
          break;
        case "paused":
        case "exhausted":
        case "empty": {
          const kind = outcome.kind;
          setDiceStatus({ kind, stats, suggestions: null });
          setRollingDice(false);
          const suggestions = await suggestBroaderFilters(filters, pool, diceMemory,
            f => isCancelled() ? Promise.resolve([]) : fetchFilteredPool(f));
          if (!isCancelled()) setDiceStatus({ kind, stats, suggestions });
          return;
        }
        case "rate-limited":
          setDiceStatus(null);
          showRateLimit(outcome.retryAfter);
          break;
        case "api-error":
          setDiceStatus(null);
          setError("The data provider isn't responding. Please try again in a moment.");
          break;
      }
    } catch (e) {
      if (isCancelled()) return;
      setDiceStatus(null);
      if (e instanceof RateLimitError) showRateLimit(e.retryAfter);
      else setError(e instanceof Error ? e.message : "Failed to roll dice.");
    }
    setRollingDice(false);
  };

  /** Applies a suggested filter change and rolls with it. */
  const rollWithFilters = (filters: RollFilters) => {
    setActiveFilters(filters);
    return rollDice(filters);
  };

  /** Lets the dice land again on stocks already shown for the current filters. */
  const replayDice = async () => {
    const rollId = rollIdRef.current;
    const pool = await fetchFilteredPool(rollFilters).catch(() => []);
    if (rollId !== rollIdRef.current) return; // filters changed or a search started meanwhile
    diceMemory.forgetSeen(pool.filter(t => matchesTupRange(diceMemory.seenPayback(t), rollFilters.tupRange)));
    return rollDice();
  };

  const resetSearch = () => {
    cancelDice();
    setHasSearched(false);
    setCompany("");
    setTicker("");
    setError("");
    setFetchLog([]);
    setPriceHistory([]);
    setGuruData(null);
  };

  // ─── URL param read on mount → auto-fetch if ticker present ───────────────

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("t");
    if (t) {
      urlOverridesRef.current = {
        hg: params.has("hg") ? Number(params.get("hg")) : null,
        gp: params.get("gp") === "10yr" ? "10yr" : null,
      };
      setTicker(t.toUpperCase());
      doFetch(t.toUpperCase());
    } else if (import.meta.env.DEV) {
      setTicker(dev.DEV_TICKER);
      setCompany(dev.DEV_COMPANY);
      setMeta(dev.DEV_META);
      setInp(dev.DEV_INP);
      setValuation(dev.DEV_VALUATION);
      setScorecard({ cashFlows: dev.DEV_CASH_FLOWS, incomeHistory: dev.DEV_INCOME_HISTORY, balanceSheetHistory: [], epsGrowthHistory: dev.DEV_EPS_GROWTH_HISTORY, description: dev.DEV_DESCRIPTION });
      setGrowthValues(dev.DEV_GROWTH_VALUES);
      setGrowthYears(dev.DEV_GROWTH_YEARS);
      setScenarioValues({
        bear: dev.DEV_SCENARIO_VALUES.bear,
        base: dev.DEV_SCENARIO_VALUES.base,
        bull: dev.DEV_SCENARIO_VALUES.bull,
      });
      setHasSearched(true);
      const origResult = calcTUP(dev.DEV_INP, "standard");
      if (origResult && origResult.epsBase > 0 && origResult.gr > 0 && origResult.rows.length >= 10) {
        const netDebt = (dev.DEV_INP.debt - dev.DEV_INP.cash) / dev.DEV_INP.shares;
        const sb = origResult.rows[6].cum - netDebt;
        const bp = origResult.rows[9].cum - netDebt;
        setStrongBuyPrice(sb > 0 ? sb : null);
        setBuyPrice(bp > 0 ? bp : null);
      }
      // Build dev guru data from mock TickerData
      setGuruData(computeGuruData({
        ...dev.DEV_INP,
        companyName: dev.DEV_COMPANY,
        ticker: dev.DEV_TICKER,
        sector: dev.DEV_META.sector,
        industry: dev.DEV_META.industry,
        historicalGrowth: dev.DEV_GROWTH_VALUES.g10,
        historicalGrowth5yr: dev.DEV_GROWTH_VALUES.g5,
        epsYearsShort: dev.DEV_GROWTH_YEARS.short,
        epsYearsLong: dev.DEV_GROWTH_YEARS.long,
        analystGrowth: dev.DEV_INP.analystGrowth,
        fwdGrowthY1: dev.DEV_SCENARIO_VALUES.base.y1,
        fwdGrowthY2: dev.DEV_SCENARIO_VALUES.base.y2,
        fwdCAGR: dev.DEV_SCENARIO_VALUES.base.cagr,
        fwdGrowthY1Bear: dev.DEV_SCENARIO_VALUES.bear.y1,
        fwdGrowthY2Bear: dev.DEV_SCENARIO_VALUES.bear.y2,
        fwdCAGRBear: dev.DEV_SCENARIO_VALUES.bear.cagr,
        fwdGrowthY1Bull: dev.DEV_SCENARIO_VALUES.bull.y1,
        fwdGrowthY2Bull: dev.DEV_SCENARIO_VALUES.bull.y2,
        fwdCAGRBull: dev.DEV_SCENARIO_VALUES.bull.cagr,
        currency: "USD",
        fxRates: { USD: 1 },
        isConverted: false,
        currencyNote: "",
        currencyMismatchWarning: "",
        divNote: "",
        peterLynchRatio: null,
        piotroski: 7,
        cashFlowHistory: dev.DEV_CASH_FLOWS,
        incomeHistory: dev.DEV_INCOME_HISTORY,
        balanceSheetHistory: [],
        epsGrowthHistory: dev.DEV_EPS_GROWTH_HISTORY,
        description: dev.DEV_DESCRIPTION,
        exchange: "NASDAQ",
        priceHistory: [],
        ...dev.DEV_DERIVED_RATIOS,
      }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── URL sync ─────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!hasSearched || !company) return;
    const params = new URLSearchParams();
    params.set("t", ticker.toUpperCase());
    const fetchedHg = growthPeriod === "5yr" ? growthValues.g5 : growthValues.g10;
    if (Math.round(inp.historicalGrowth * 10) !== Math.round(fetchedHg * 10)) {
      params.set("hg", String(Math.round(inp.historicalGrowth * 10) / 10));
    }
    if (growthPeriod === "10yr") {
      params.set("gp", "10yr");
    }
    history.replaceState(null, "", "?" + params.toString());
  }, [hasSearched, company, ticker, inp.historicalGrowth, growthPeriod, growthValues]);

  // ─── Return ───────────────────────────────────────────────────────────────

  return {
    // Search / dice UI
    ticker, setTicker, loading, error, retryAfter, fetchLog,
    rollingDice, dicePhrase, diceStatus,
    isFilterOpen, setIsFilterOpen, rollFilters, setRollFilters, hasActiveFilters,

    // Actions
    doFetch, rollDice, rollWithFilters, replayDice, cancelDice, resetSearch,

    // Fetched data
    company, meta, currency, fxRates, isConverted, currencyNote, currencyMismatchWarning,
    valuation, scorecard, hasSearched,
    strongBuyPrice, buyPrice, guruData,

    // Shared mutable state
    inp, setInp,
    priceHistory,
    growthPeriod, setGrowthPeriod,
    growthScenario, setGrowthScenario,
    growthValues, growthYears,
    scenarioValues, hasScenarioData,
  };
}
