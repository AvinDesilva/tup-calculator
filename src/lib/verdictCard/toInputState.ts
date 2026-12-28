import type { InputState, TickerData } from "../types.ts";

/** The calculator's starting inputs for a looked-up stock. */
export function toInputState(data: TickerData): InputState {
  return {
    marketCap: data.marketCap, debt: data.debt, cash: data.cash, shares: data.shares,
    ttmEPS: data.ttmEPS, forwardEPS: data.forwardEPS,
    historicalGrowth: data.historicalGrowth5yr, analystGrowth: data.analystGrowth,
    fwdGrowthY1: data.fwdGrowthY1, fwdGrowthY2: data.fwdGrowthY2, fwdCAGR: data.fwdCAGR,
    fwdGrowthSource: data.fwdGrowthSource,
    revenuePerShare: data.revenuePerShare, targetMargin: data.targetMargin,
    inceptionGrowth: data.inceptionGrowth, breakEvenYear: data.breakEvenYear,
    currentPrice: data.currentPrice, sma200: data.sma200,
    dividendYield: data.dividendYield || 0, operatingMargin: data.operatingMargin ?? null,
    lifecycleStage: data.lifecycleStage, growthOverrides: {}, decayMode: "ff",
    isFinancial: data.sector === "Financial Services",
  };
}
