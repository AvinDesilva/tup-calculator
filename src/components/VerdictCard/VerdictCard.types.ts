import type { TUPResult, GrowthScenario, PriceMode } from "../../lib/types.ts";
import type { PriceTargets } from "../../lib/verdictCard/priceTargets.ts";

export interface PayoutPanelProps {
  /** The closed machine puts the controls and the signals on separate pages. */
  show?: "all" | "controls" | "signals";
  result: TUPResult;
  currentPrice: number;
  targets: PriceTargets;
  onGrowthStep: (delta: number) => void;
  onGrowthSet: (val: number) => void;
  growthScenario: GrowthScenario;
  onScenarioChange: (s: GrowthScenario) => void;
  hasScenarioData: boolean;
  priceMode: PriceMode;
  onPriceModeChange: (mode: PriceMode) => void;
}
