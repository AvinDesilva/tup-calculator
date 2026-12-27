import type { GICS_SECTORS } from "../constants.ts";

// Fund holdings need FMP's top plan, but index members don't. So the ETF filter
// offers one fund for each index FMP lists, plus the total US market.

export interface EtfUniverse {
  ticker: string;
  /** Shown next to the ticker. */
  tracks: string;
  /** FMP endpoint listing the index members. */
  index: "sp500-constituent" | "nasdaq-constituent" | "dowjones-constituent";
  /**
   * Only this sector of the index, by FMP's own sector labels. The real funds
   * use GICS sectors, so a few companies differ.
   */
  sector?: typeof GICS_SECTORS[number];
  /** Every US company as well as the index members. */
  totalMarket?: boolean;
}

const sp500 = "sp500-constituent";

export const ETFS: EtfUniverse[] = [
  // Index members cover US-listed companies based abroad (Linde, Accenture),
  // which this fund holds but a country check alone would miss.
  { ticker: "VTI", tracks: "Total US market", index: sp500, totalMarket: true },
  { ticker: "SPY", tracks: "S&P 500", index: sp500 },
  { ticker: "QQQ", tracks: "Nasdaq-100", index: "nasdaq-constituent" },
  { ticker: "DIA", tracks: "Dow Jones 30", index: "dowjones-constituent" },
  { ticker: "XLK", tracks: "S&P 500 Technology", index: sp500, sector: "Technology" },
  { ticker: "XLV", tracks: "S&P 500 Healthcare", index: sp500, sector: "Healthcare" },
  { ticker: "XLF", tracks: "S&P 500 Financials", index: sp500, sector: "Financial Services" },
  { ticker: "XLY", tracks: "S&P 500 Consumer Cyclical", index: sp500, sector: "Consumer Cyclical" },
  { ticker: "XLP", tracks: "S&P 500 Consumer Defensive", index: sp500, sector: "Consumer Defensive" },
  { ticker: "XLC", tracks: "S&P 500 Communication", index: sp500, sector: "Communication Services" },
  { ticker: "XLI", tracks: "S&P 500 Industrials", index: sp500, sector: "Industrials" },
  { ticker: "XLE", tracks: "S&P 500 Energy", index: sp500, sector: "Energy" },
  { ticker: "XLB", tracks: "S&P 500 Materials", index: sp500, sector: "Basic Materials" },
  { ticker: "XLRE", tracks: "S&P 500 Real Estate", index: sp500, sector: "Real Estate" },
  { ticker: "XLU", tracks: "S&P 500 Utilities", index: sp500, sector: "Utilities" },
];
