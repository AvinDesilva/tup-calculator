import { describe, it, expect } from "vitest";
import { projectionNote, projectionRates } from "./projection.ts";
import type { ForecastGrowth } from "../../lib/verdictCard/growthScenarios.ts";
import type { TUPResult } from "../../lib/types.ts";

const forecast = (cagr: number | null, loss = false): ForecastGrowth => ({ y1: 0, y2: null, cagr, loss });
const result = (epsBase: number, grTerminal: number) => ({ epsBase, grTerminal }) as TUPResult;
const money = (n: number) => `$${n.toFixed(2)}`;

describe("price projection", () => {
  const all = (f: ForecastGrowth) => ({ bear: f, base: f, bull: f });

  it("uses each scenario's own forecast", () => {
    const s = { bear: forecast(5), base: forecast(10), bull: forecast(20) };
    const rates = projectionRates(s, result(1, 0.5));
    expect(rates).toEqual({ bear: 5, base: 10, bull: 20 });
    expect(projectionNote(s, rates, 1, money)).toBeNull();
  });
  it("without forecasts, goes by the payback's growth rate", () => {
    expect(projectionRates(all(forecast(null)), result(1, 0.1))).toEqual({ bear: 5, base: 10, bull: 15 });
  });
  it("draws nothing from past growth when a loss is expected", () => {
    const s = all(forecast(null, true));
    const rates = projectionRates(s, result(1, 0.44));
    expect(rates).toEqual({ bear: null, base: null, bull: null });
    expect(projectionNote(s, rates, -0.98, money)).toMatch(/loss of \$0\.98 a share this fiscal year/);
    expect(projectionNote(s, rates, 2, money)).toMatch(/within two years/);
  });
  it("draws nothing for a loss-making company without forecasts", () => {
    const s = all(forecast(null));
    const rates = projectionRates(s, result(-1, 0.44));
    expect(rates.base).toBeNull();
    expect(projectionNote(s, rates, 0, money)).toMatch(/no earnings forecast/);
  });
  it("leaves out only the case that ends in a loss", () => {
    const s = { bear: forecast(null, true), base: forecast(10), bull: forecast(20) };
    const rates = projectionRates(s, result(1, 0.1));
    expect(rates).toEqual({ bear: null, base: 10, bull: 20 });
    expect(projectionNote(s, rates, 1, money)).toBe("No bear projection: that forecast ends in a loss.");
  });
});
