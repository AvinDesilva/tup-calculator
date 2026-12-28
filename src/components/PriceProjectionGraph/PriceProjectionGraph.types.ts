import type { GrowthScenario, HistoricalPricePoint, LifecycleStage, TUPResult } from "../../lib/types.ts";
import type { ForecastGrowth } from "../../lib/verdictCard/growthScenarios.ts";

export interface PriceProjectionGraphProps {
  priceHistory: HistoricalPricePoint[];
  currentPrice: number;
  ticker: string;
  scenarioValues: Record<GrowthScenario, ForecastGrowth>;
  /** Next reported year's forecast, below zero when a loss is expected. */
  forwardEPS: number;
  growthScenario: GrowthScenario;
  result: TUPResult | null;
  sma200: number;
  rollingDice: boolean;
  onScenarioChange?: (s: GrowthScenario) => void;
  lifecycleStage?: LifecycleStage | null;
  dividendYield?: number;
}
