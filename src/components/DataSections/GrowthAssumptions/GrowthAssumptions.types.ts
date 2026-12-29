import type { InputState } from "../../../lib/types.ts";

export interface GrowthAssumptionsProps {
  inp: InputState;
  growthPeriod: "5yr" | "10yr";
  growthYears: { short: number; long: number };
  onGrowthPeriodChange: (period: "5yr" | "10yr") => void;
}
