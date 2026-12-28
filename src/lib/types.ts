// ─── Domain literals ──────────────────────────────────────────────────────────

export type Mode = "standard" | "preprofit";

export type GrowthScenario = "bear" | "base" | "bull";

export type VerdictKey = "strong_buy" | "buy" | "hold" | "stretched" | "spec_buy" | "avoid";

export type LifecycleStage = "startup" | "young_growth" | "high_growth" | "mature_growth" | "mature_stable" | "decline";

export type DecayMode = "ff" | "vdr" | "none";

export type PriceMode = "adj" | "listed";

// ─── Calculator inputs ────────────────────────────────────────────────────────

/** What next year's forecast growth was worked out from. */
export type ForecastSource = "earnings" | "revenue" | "past";

export interface InputState {
  marketCap: number;
  debt: number;
  cash: number;
  shares: number;
  ttmEPS: number;
  forwardEPS: number;
  historicalGrowth: number;
  analystGrowth: number;
  fwdGrowthY1: number;
  fwdGrowthY2: number | null;
  fwdCAGR: number | null;
  fwdGrowthSource?: ForecastSource;
  revenuePerShare: number;
  targetMargin: number;
  inceptionGrowth: number;
  breakEvenYear: number;
  currentPrice: number;
  sma200: number;
  dividendYield: number;
  operatingMargin: number | null;
  lifecycleStage: LifecycleStage | null;
  growthOverrides: Record<number, number>;
  decayMode: DecayMode;
  /** Banks, insurers and lenders: debt and cash are their raw material, so they stay out of the adjusted price. */
  isFinancial?: boolean;
}

// ─── Roll Dice filters ───────────────────────────────────────────────────────

export type MarketCapTier = "Micro" | "Small" | "Mid" | "Large";

export type ExchangeFilter = "NYSE" | "NASDAQ" | "LSE" | "TSX";

export type TupRangeFilter = "≤7" | "8–9" | "10–12" | "13–15" | "15+";

export interface RollFilters {
  marketCap: MarketCapTier[];    // empty = All
  sector: string;
  exchange: ExchangeFilter[];    // empty = All
  indexEtf: string;
  tupRange: TupRangeFilter[];   // empty = default (pb > 4 && pb < 18)
}

// ─── calcTUP result ───────────────────────────────────────────────────────────

export interface TUPRow {
  year: number;
  growthRate: number;
  annual: number;
  cum: number;
  remaining: number;
}

export interface TUPResult {
  adjPrice: number;
  epsBase: number;
  gr: number;
  grY1: number;
  grY2: number;
  grTerminal: number;
  threshold: number;
  payback: number | null;
  paybackNote: string | null;
  rows: TUPRow[];
  verdict: VerdictKey;
  fallingKnife: boolean;
  tamWarning: boolean;
  /** Set when very fast growth was held back: the payback it would have had otherwise. */
  growthLimit: { paybackWithout: number | null } | null;
  startYr: number;
  sma200: number;
}

// ─── FMP API response shapes (all fields optional — FMP returns partial data) ─

export interface FMPProfile {
  exchangeShortName?: string;
  exchange?: string;
  currency?: string;
  country?: string;
  companyName?: string;
  description?: string;
  sector?: string;
  industry?: string;
  mktCap?: number;
  marketCap?: number;
  /** FMP stable /profile: trailing annual dividend per share. */
  lastDividend?: number;
  /** Legacy FMP v3 field name for the dividend rate — kept as a fallback alias. */
  lastDiv?: number;
  price?: number;
  beta?: number;
}

export interface FMPQuote {
  eps?: number;
  sharesOutstanding?: number;
  priceAvg200?: number;
  dividendYield?: number;
  price?: number;
  marketCap?: number;
}

export interface FMPBalanceSheet {
  reportedCurrency?: string;
  calendarYear?: string | number;
  date?: string;
  totalDebt?: number;
  longTermDebt?: number;
  cashAndCashEquivalents?: number;
  cashAndShortTermInvestments?: number;
  totalAssets?: number;
  totalCurrentAssets?: number;
  totalCurrentLiabilities?: number;
  retainedEarnings?: number;
  totalLiabilities?: number;
  totalStockholdersEquity?: number;
}

export interface FMPIncomeStatement {
  reportedCurrency?: string;
  revenue?: number;
  netIncome?: number;
  calendarYear?: string | number;
  fiscalYear?: string | number;
  date?: string;
  weightedAverageShsOut?: number;
  weightedAverageShsOutDil?: number;
  operatingIncome?: number;
  grossProfit?: number;
  eps?: number;
  epsDiluted?: number;
}

export interface FMPEstimate {
  date?: string;
  epsAvg?: number;
  epsHigh?: number;
  epsLow?: number;
  revenueAvg?: number;
  numAnalystsEps?: number;
}



export interface FMPDividend {
  adjDividend?: number;
  dividend?: number;
  frequency?: string;
  date?: string;
}

export interface FMPDividendHistory {
  historical?: FMPDividend[];
}

export interface FMPCashFlow {
  reportedCurrency?: string;
  calendarYear?: string | number;
  date?: string;
  operatingCashFlow?: number;
  netCashProvidedByOperatingActivities?: number;
  freeCashFlow?: number;
  capitalExpenditure?: number;
}

// ─── EPS growth history point ────────────────────────────────────────────────

export interface EpsGrowthPoint {
  year: string;
  growth: number; // decimal, e.g. 0.15 = 15%
}

// ─── Historical price point ───────────────────────────────────────────────────

export interface HistoricalPricePoint {
  date: string;   // "YYYY-MM-DD"
  close: number;
}

// ─── lookupTicker return ──────────────────────────────────────────────────────

export interface TickerData {
  companyName: string;
  ticker: string;
  sector: string;
  industry: string;
  marketCap: number;
  debt: number;
  cash: number;
  shares: number;
  ttmEPS: number;
  forwardEPS: number;
  historicalGrowth: number;
  historicalGrowth5yr: number;
  epsYearsShort: number;
  epsYearsLong: number;
  analystGrowth: number;
  fwdGrowthY1: number;
  fwdGrowthY2: number | null;
  fwdGrowthSource: ForecastSource;
  /** Forecast earnings growth per year; null when it can't be worked out. */
  fwdCAGR: number | null;
  /** The forecasts start or end in a loss, so they give no growth rate to project. */
  fwdLoss: boolean;
  fwdGrowthY1Bear: number | null;
  fwdGrowthY2Bear: number | null;
  fwdCAGRBear: number | null;
  fwdLossBear: boolean;
  fwdGrowthY1Bull: number | null;
  fwdGrowthY2Bull: number | null;
  fwdCAGRBull: number | null;
  fwdLossBull: boolean;
  revenuePerShare: number;
  targetMargin: number;
  inceptionGrowth: number;
  breakEvenYear: number;
  currentPrice: number;
  sma200: number;
  dividendYield: number;
  operatingMargin: number | null;
  lifecycleStage: LifecycleStage | null;
  divNote: string;
  peterLynchRatio: number | null;
  piotroski: number | null;
  /** Currency of every amount here: the one the stock is priced in. */
  currency: string;
  /** Rates used to get there, by reporting currency, for statements fetched later. */
  fxRates: Record<string, number>;
  isConverted: boolean;
  currencyNote: string;
  currencyMismatchWarning: string;
  cashFlowHistory: FMPCashFlow[];
  incomeHistory: FMPIncomeStatement[];
  balanceSheetHistory: FMPBalanceSheet[];
  epsGrowthHistory: EpsGrowthPoint[];
  description: string;
  exchange: string;
  priceHistory: HistoricalPricePoint[];
  // Derived financial ratios (computed in lookupTicker)
  beta: number | null;
  currentRatio: number | null;
  debtToEquity: number | null;
  returnOnEquity: number | null;
  returnOnAssets: number | null;
  grossMargin: number | null;
  profitMargin: number | null;
  bookValuePerShare: number | null;
  peRatio: number | null;
  pbRatio: number | null;
  freeCashFlowPerShare: number | null;
}
