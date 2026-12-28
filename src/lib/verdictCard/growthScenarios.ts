import type { GrowthScenario, TickerData } from "../types.ts";

export interface ForecastGrowth {
  y1: number;
  y2: number | null;
  cagr: number | null;
  /** These forecasts start or end in a loss. */
  loss?: boolean;
}

/** Forecast growth for each scenario. Without its own forecast, bear or bull is the same as base. */
export function growthScenarios(d: TickerData): Record<GrowthScenario, ForecastGrowth> {
  const base = { y1: d.fwdGrowthY1, y2: d.fwdGrowthY2, cagr: d.fwdCAGR, loss: d.fwdLoss };
  return {
    bear: d.fwdGrowthY1Bear != null ? { y1: d.fwdGrowthY1Bear, y2: d.fwdGrowthY2Bear, cagr: d.fwdCAGRBear, loss: d.fwdLossBear } : base,
    base,
    bull: d.fwdGrowthY1Bull != null ? { y1: d.fwdGrowthY1Bull, y2: d.fwdGrowthY2Bull, cagr: d.fwdCAGRBull, loss: d.fwdLossBull } : base,
  };
}
