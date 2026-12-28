import { describe, it, expect } from "vitest";
import { blendGrowth, calcTUP } from "./calcTUP.ts";
import { priceTargets } from "./priceTargets.ts";
import { stepGrowth, setGrowth } from "./adjustGrowth.ts";
import type { InputState, LifecycleStage } from "../types.ts";

// Every expected year here can be checked by hand: one share, EPS of 1, the
// same growth rate everywhere, no fade unless stated.
function make(price: number, growth: number, over: Partial<InputState> = {}): InputState {
  return {
    marketCap: price, debt: 0, cash: 0, shares: 1, ttmEPS: 1, forwardEPS: 1,
    historicalGrowth: growth, analystGrowth: growth, fwdGrowthY1: growth, fwdGrowthY2: growth, fwdCAGR: null,
    revenuePerShare: 0, targetMargin: 15, inceptionGrowth: 0, breakEvenYear: 0,
    currentPrice: price, sma200: 0, dividendYield: 0, operatingMargin: null, lifecycleStage: null,
    growthOverrides: {}, decayMode: "none", ...over,
  };
}
const run = (inp: InputState, target?: number) => calcTUP(inp, "standard", target)!;
const payback = (inp: InputState, target?: number) => run(inp, target).payback;
const rates = (inp: InputState, years: number) => run(inp).rows.slice(0, years).map(r => +r.growthRate.toFixed(2));

describe("payback year", () => {
  it.each([
    [10, 0, 10], [10.01, 0, 11], // 1 a year
    [30, 100, 4], [30.01, 100, 5], // 2 + 4 + 8 + 16
    [30, 0, 30], [30.01, 0, null],
    [0.9, -50, 2 + 2], // 0.5 + 0.25 + 0.125 + 0.0625 = 0.94
    [1, -50, null], // shrinking earnings that never get there
    [10, -100, null],
  ])("price %d at %d%% growth", (price, growth, years) => {
    const r = run(make(price, growth));
    expect(r.payback).toBe(years);
    expect(r.paybackNote).toBeNull();
  });

  it("averages last year's and next year's earnings", () => {
    expect(payback(make(10, 0, { ttmEPS: 0, forwardEPS: 4 }))).toBe(5);
  });
  it("adds debt and subtracts cash", () => {
    expect(payback(make(10, 0, { debt: 7, cash: 2 }))).toBe(15);
    expect(payback(make(10, 0, { debt: 2, cash: 7 }))).toBe(5);
  });
  it("leaves debt and cash out for financial companies", () => {
    expect(run(make(10, 0, { debt: 7, cash: 200, isFinancial: true }))).toMatchObject({ adjPrice: 10, payback: 10, paybackNote: null });
  });
  it("measures against the listed price when asked", () => {
    expect(payback(make(10, 0, { debt: 7 }), 10)).toBe(10);
    expect(payback(make(10, 0, { cash: 50 }), 10)).toBe(10);
  });
  it("adds the dividend yield to growth", () => {
    expect(payback(make(30, 90, { dividendYield: 10 }))).toBe(4);
  });
  it("applies a yearly growth override to that year only", () => {
    expect(rates(make(10, 0, { growthOverrides: { 2: 100 } }), 3)).toEqual([0, 100, 0]);
    expect(payback(make(5, 0, { growthOverrides: { 2: 100 } }))).toBe(3); // 1 + 2 + 2
  });
  it("earnings that fall by more than 100% stop at zero", () => {
    expect(run(make(10, 0, { growthOverrides: { 2: -150, 3: -150 } })).rows[29].cum).toBe(1);
  });
  it("never pays back from losses", () => {
    expect(payback(make(10, 20, { ttmEPS: -3, forwardEPS: 1 }))).toBeNull();
  });
  it("explains when there is no answer", () => {
    expect(run(make(10, 0, { cash: 11 }))).toMatchObject({ payback: null, paybackNote: expect.stringMatching(/negative/) });
    expect(run(make(0, 0, { debt: 5 }))).toMatchObject({ payback: null, paybackNote: expect.stringMatching(/Market value/) });
  });
});

describe("verdict", () => {
  const verdict = (years: number, over = {}) => run(make(years, 0, over)).verdict;
  const falling = (years: number) => verdict(years, { sma200: years + 1 });

  it.each([
    [7, "strong_buy"], [8, "buy"], [9, "buy"], [10, "hold"], [12, "hold"], [13, "stretched"], [15, "stretched"], [16, "avoid"], [31, "avoid"],
  ])("%d years", (years, expected) => {
    expect(verdict(years)).toBe(expected);
    expect(verdict(years, { sma200: years })).toBe(expected); // at the average isn't below it
  });
  it("below the 200-day average, only buys survive, as speculative", () => {
    expect([7, 9, 10, 15, 16].map(falling)).toEqual(["spec_buy", "spec_buy", "avoid", "avoid", "avoid"]);
  });
});

describe("growth fade", () => {
  it.each<[LifecycleStage | null, number]>([
    [null, 0], ["startup", 7], ["young_growth", 5], ["high_growth", 3], ["mature_growth", 5], ["mature_stable", 3], ["decline", 3],
  ])("%s holds for %d years, then loses 5 points a year", (stage, hold) => {
    expect(rates(make(10, 20, { lifecycleStage: stage, decayMode: "ff" }), hold + 2)).toEqual([...Array(hold).fill(20), 15, 10]);
  });
  it("stops at 3% plus the dividend yield", () => {
    expect(rates(make(10, 10, { decayMode: "ff" }), 4)).toEqual([5, 3, 3, 3]);
    expect(rates(make(10, 8, { dividendYield: 2, decayMode: "ff" }), 3)).toEqual([5, 5, 5]);
    expect(rates(make(10, 2, { decayMode: "ff" }), 3)).toEqual([2, 2, 2]);
    expect(rates(make(10, -4, { decayMode: "ff" }), 3)).toEqual([-4, -4, -4]);
  });
  it("variable model: faster for faster growers, thin margins and losses", () => {
    const vdr = (growth: number, over = {}) => rates(make(10, growth, { decayMode: "vdr", ...over }), 2);
    expect(vdr(24)).toEqual([20.4, 16.8]); // 15% of the rate a year
    expect(vdr(24, { operatingMargin: 25 })).toEqual([21.12, 18.24]); // × 0.8
    expect(vdr(24, { operatingMargin: 2 })).toEqual([19.68, 15.36]); // × 1.2
    expect(vdr(24, { ttmEPS: -1, forwardEPS: 3 })).toEqual([19.5, 15]); // × 1.25
    expect(vdr(10)).toEqual([8, 6]); // at least 2 points
    expect(vdr(6)).toEqual([5, 5]); // 5% floor
  });
});

describe("very fast growth", () => {
  const startup = { lifecycleStage: "startup", decayMode: "ff" } as const; // no fade for 7 years

  it("counts in full for a year, then at 30%, in both fade models", () => {
    expect(rates(make(10, 60, startup), 4)).toEqual([60, 30, 30, 30]);
    expect(rates(make(10, 60, { ...startup, decayMode: "vdr" }), 4)).toEqual([60, 30, 30, 30]);
  });
  it("then fades as usual", () => {
    expect(rates(make(10, 60, { lifecycleStage: "high_growth", decayMode: "ff" }), 6)).toEqual([60, 30, 30, 25, 20, 15]);
  });
  it("leaves growth of 30% or less, and dividends, alone", () => {
    expect(rates(make(10, 29.9, startup), 3)).toEqual([29.9, 29.9, 29.9]);
    expect(rates(make(10, 28, { ...startup, dividendYield: 6 }), 3)).toEqual([34, 34, 34]);
    expect(rates(make(10, 40, { ...startup, dividendYield: 6 }), 3)).toEqual([46, 36, 36]);
  });
  it("lasts when the fade is switched off, and doesn't touch years set by hand", () => {
    expect(rates(make(10, 60), 3)).toEqual([60, 60, 60]);
    expect(rates(make(10, 60, { ...startup, growthOverrides: { 2: 90 } }), 3)).toEqual([60, 90, 30]);
  });
  it("says what the payback would be without the limit", () => {
    // 2 + 4 + 8 + 16 = 30 without it; 2 + 2.6 + 3.38 + 4.39 + 5.71 + 7.43 = 25.5, year 7 adds 9.65
    expect(run(make(30, 100, startup))).toMatchObject({ payback: 7, growthLimit: { paybackWithout: 4 } });
    expect(run(make(30, 28, { ...startup, dividendYield: 6 })).growthLimit).toBeNull();
    expect(run(make(30, 100)).growthLimit).toBeNull();
  });
  it("counts towards the 10-year revenue warning only while it lasts", () => {
    const over = { revenuePerShare: 2e11 }; // $200B growing 60%: $22T if it never slowed
    expect(run(make(10, 60, over)).tamWarning).toBe(true);
    expect(run(make(10, 60, { ...over, decayMode: "ff", lifecycleStage: "high_growth" })).tamWarning).toBe(false);
  });
});

describe("price targets", () => {
  const targets = (inp: InputState, mode: "adj" | "listed" = "adj") => priceTargets(inp, run(inp), mode);

  it("are the highest prices that still earn each verdict", () => {
    const inp = make(20, 13, { decayMode: "ff", lifecycleStage: "high_growth", debt: 3 });
    const { deepDiscount, fairPrice } = targets(inp);
    const at = (price: number) => run({ ...inp, marketCap: price, currentPrice: price }).verdict;
    expect([at(deepDiscount! - 0.001), at(deepDiscount! + 0.001)]).toEqual(["strong_buy", "buy"]);
    expect([at(fairPrice! - 0.001), at(fairPrice! + 0.001)]).toEqual(["buy", "hold"]);
  });
  it("take off net debt, except for listed prices and financial companies", () => {
    const over = { debt: 3, cash: 1 };
    expect(targets(make(20, 0, over))).toEqual({ deepDiscount: 5, fairPrice: 7 });
    expect(targets(make(20, 0, over), "listed")).toEqual({ deepDiscount: 7, fairPrice: 9 });
    expect(targets(make(20, 0, { ...over, isFinancial: true }))).toEqual({ deepDiscount: 7, fairPrice: 9 });
  });
  it("exist for shrinking earnings, but not for losses or heavy debt", () => {
    expect(targets(make(20, -50)).deepDiscount).toBeCloseTo(1 - 0.5 ** 7);
    expect(targets(make(20, 0, { ttmEPS: -5 }))).toEqual({ deepDiscount: null, fairPrice: null });
    expect(targets(make(20, 0, { debt: 8 }))).toEqual({ deepDiscount: null, fairPrice: 1 });
  });
});

describe("growth buttons", () => {
  const mixed = make(20, 5, { historicalGrowth: -20, fwdGrowthY1: -5.93, fwdGrowthY2: -19.68, fwdCAGR: -8, growthOverrides: { 3: 5 } });

  it("move the overall rate by the step, also for shrinking earnings", () => {
    expect(run(stepGrowth(mixed, -1)).gr).toBeCloseTo(run(mixed).gr - 0.01, 3);
    expect(run(stepGrowth(mixed, 1)).gr).toBeCloseTo(run(mixed).gr + 0.01, 3);
    expect(stepGrowth(mixed, 1).growthOverrides).toEqual({});
  });
  it("step down and up again returns to the start", () => {
    expect(stepGrowth(stepGrowth(mixed, -1), 1)).toEqual({ ...mixed, growthOverrides: {} });
  });
  it.each([
    ["a loss and a recovery", { fwdGrowthY1: -100, fwdGrowthY2: 100 }],
    ["a near-zero year", { fwdGrowthY1: -99, fwdGrowthY2: 9900 }],
    ["both years at the floor", { fwdGrowthY1: -100, fwdGrowthY2: -100 }],
  ])("move one point at a time, there and back, with %s", (_, over) => {
    const start = { ...mixed, ...over };
    const rate = (inp: InputState) => run(inp).gr * 100;
    for (const step of [1, -1]) {
      expect(rate(stepGrowth(start, step))).toBeCloseTo(rate(start) + step, 0);
      expect(rate(stepGrowth(stepGrowth(start, step), -step))).toBeCloseTo(rate(start), 0);
    }
  });
  it("stop at -100%", () => {
    expect(run(stepGrowth(make(20, -100), -1)).gr).toBe(-1);
  });
  it("typing a rate gives exactly that rate, dividend included", () => {
    for (const rate of [12, 0, -7]) expect(run(setGrowth({ ...mixed, dividendYield: 3 }, rate)).gr * 100).toBeCloseTo(rate);
  });
  it("keep a missing second-year forecast missing", () => {
    expect(stepGrowth({ ...mixed, fwdGrowthY2: null, fwdCAGR: null }, 1)).toMatchObject({ fwdGrowthY2: null, fwdCAGR: null });
  });
});

describe("the growth steps shown on the Logic tab", () => {
  it.each([
    ["a profit", { historicalGrowth: 20, fwdGrowthY1: 15, fwdGrowthY2: 12, dividendYield: 2 }, 17.5],
    ["a loss", { ttmEPS: 0.5, forwardEPS: -1, historicalGrowth: 44, fwdGrowthY1: 23, fwdGrowthY2: null }, 44],
  ])("end at the payback's own rate from %s", (_, over, histBlended) => {
    const inp = make(10, 0, over);
    expect(blendGrowth(inp).histBlended).toBe(histBlended);
    expect(blendGrowth(inp).blended + inp.dividendYield).toBeCloseTo(run(inp).gr * 100, 10);
  });
});
