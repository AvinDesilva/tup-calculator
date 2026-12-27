import type { InputState } from "../types.ts";
import { calcTUP } from "./calcTUP.ts";

const overallRate = (inp: InputState) => (calcTUP(inp, "standard")?.gr ?? 0) * 100;

/** Moves the overall growth rate by `points`, as the − and + buttons do. */
export function stepGrowth(inp: InputState, points: number): InputState {
  const shift = (rate: number) => Math.max(-100, rate + points);
  const shifted = {
    ...inp,
    historicalGrowth: shift(inp.historicalGrowth),
    analystGrowth: shift(inp.analystGrowth),
    fwdGrowthY1: shift(inp.fwdGrowthY1),
    fwdGrowthY2: inp.fwdGrowthY2 != null ? shift(inp.fwdGrowthY2) : null,
    fwdCAGR: inp.fwdCAGR != null ? shift(inp.fwdCAGR) : null,
    growthOverrides: {},
  };
  // Near -100% shifting the inputs can move the blend by far more or less than the step
  const target = Math.max(-100, overallRate(inp) + points);
  return Math.abs(overallRate(shifted) - target) < 0.1 ? shifted : setGrowth(inp, target);
}

/** Sets the inputs so the overall growth rate, dividend included, comes out at `rate`. */
export function setGrowth(inp: InputState, rate: number): InputState {
  const beforeDividend = rate - (inp.dividendYield || 0);
  return {
    ...inp,
    historicalGrowth: beforeDividend,
    analystGrowth: beforeDividend,
    fwdGrowthY1: beforeDividend,
    fwdGrowthY2: inp.fwdGrowthY2 != null ? beforeDividend : null,
    fwdCAGR: inp.fwdCAGR != null ? beforeDividend : null,
    growthOverrides: {},
  };
}
