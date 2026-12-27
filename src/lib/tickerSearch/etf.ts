import type { GICS_SECTORS } from "../constants.ts";

// Fund holdings need FMP's top plan, but index members don't. So the ETF box
// supports funds that track an index FMP lists, plus the total US market.

type Sector = typeof GICS_SECTORS[number];

export interface EtfUniverse {
  /** FMP endpoint listing the index members. */
  index: "sp500-constituent" | "nasdaq-constituent" | "dowjones-constituent";
  /** Only this sector of the index. */
  sector?: Sector;
  /** Every US company as well as the index members. */
  totalMarket?: boolean;
}

const SP500: EtfUniverse = { index: "sp500-constituent" };
const NASDAQ100: EtfUniverse = { index: "nasdaq-constituent" };
const DOW: EtfUniverse = { index: "dowjones-constituent" };
// Index members cover US-listed companies based abroad (Linde, Accenture),
// which these funds hold but a country check alone would miss.
const TOTAL_MARKET: EtfUniverse = { index: "sp500-constituent", totalMarket: true };
const sp500Sector = (sector: Sector): EtfUniverse => ({ index: "sp500-constituent", sector });

const ETFS = new Map<string, EtfUniverse>(Object.entries({
  VTI: TOTAL_MARKET, ITOT: TOTAL_MARKET,
  SPY: SP500, VOO: SP500, IVV: SP500, SPYM: SP500, SPLG: SP500, RSP: SP500,
  QQQ: NASDAQ100, QQQM: NASDAQ100, QQQE: NASDAQ100,
  DIA: DOW,
  XLK: sp500Sector("Technology"),
  XLV: sp500Sector("Healthcare"),
  XLF: sp500Sector("Financial Services"),
  XLY: sp500Sector("Consumer Cyclical"),
  XLC: sp500Sector("Communication Services"),
  XLI: sp500Sector("Industrials"),
  XLP: sp500Sector("Consumer Defensive"),
  XLE: sp500Sector("Energy"),
  XLRE: sp500Sector("Real Estate"),
  XLU: sp500Sector("Utilities"),
  XLB: sp500Sector("Basic Materials"),
}));

export const SUPPORTED_ETFS = [...ETFS.keys()];

export const normalizeEtf = (ticker: string) => ticker.trim().toUpperCase();

export function etfUniverse(ticker: string): EtfUniverse | undefined {
  return ETFS.get(normalizeEtf(ticker));
}

export function unsupportedEtfMessage(ticker: string): string {
  return `${normalizeEtf(ticker)} isn't supported. Try VTI, SPY, QQQ, DIA or a sector fund like XLK.`;
}
