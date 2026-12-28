import type { GrowthScenario, TUPResult } from "../../lib/types.ts";
import type { ForecastGrowth } from "../../lib/verdictCard/growthScenarios.ts";

type Scenarios = Record<GrowthScenario, ForecastGrowth>;
export type ProjectionRates = Record<GrowthScenario, number | null>;

/**
 * Yearly growth in % to project the price with, per scenario. Null means there
 * is nothing to project: the forecasts give no rate because of a loss, or there
 * are none and the company is losing money.
 */
export function projectionRates(scenarios: Scenarios, result: TUPResult | null): ProjectionRates {
  const losingMoney = result != null && result.epsBase <= 0;
  const fallback = losingMoney ? null : (result?.grTerminal ?? 0.1) * 100;
  const rate = (s: GrowthScenario, share: number) => {
    const { cagr, loss } = scenarios[s];
    if (loss) return null;
    return cagr ?? (fallback != null ? fallback * share : null);
  };
  return { bear: rate("bear", 0.5), base: rate("base", 1), bull: rate("bull", 1.5) };
}

/** Says why projection lines are missing; null when all three are there. */
export function projectionNote(scenarios: Scenarios, rates: ProjectionRates, forwardEPS: number, money: (n: number) => string): string | null {
  const missing = (["bear", "base", "bull"] as const).filter(s => rates[s] == null);
  if (missing.length === 0) return null;
  if (missing.length < 3) {
    return `No ${missing.join(" or ")} projection: ${missing.length > 1 ? "those forecasts end" : "that forecast ends"} in a loss.`;
  }
  if (forwardEPS < 0) return `No price projection: analysts expect a loss of ${money(-forwardEPS)} a share this fiscal year, so there is no earnings growth to project.`;
  if (scenarios.base.loss) return "No price projection: analysts expect a loss within two years, so there is no earnings growth to project.";
  return "No price projection: the company is losing money and there is no earnings forecast to go by.";
}
