import { describe, it, expect } from "vitest";
import { buildSnapshots, computeSummary } from "./buildSnapshots.ts";
import type { BacktestRow } from "./types.ts";

const YEAR = 365.25 * 24 * 3600 * 1000;
const weekly = (from: number, price: (year: number) => number) => Array.from({ length: 52 * 14 }, (_, i) => {
  const t = Date.UTC(from, 0, 1) + (i * YEAR) / 52;
  return { date: new Date(t).toISOString().slice(0, 10), close: price(new Date(t).getUTCFullYear()) };
});

/** One share, EPS newest first, last year 2025, flat price of 20. */
const snapshots = (eps: number[], isFinancial = false) => buildSnapshots(
  eps.map((e, i) => ({ date: `${2025 - i}-12-31`, netIncome: e, epsDiluted: e, weightedAverageShsOut: 1, weightedAverageShsOutDil: 1, revenue: 100, operatingIncome: 10 })),
  eps.map((_, i) => ({ date: `${2025 - i}-12-31`, totalDebt: 6, cashAndShortTermInvestments: 2 })),
  weekly(2014, () => 20), weekly(2014, () => 100), 1, isFinancial,
);
const year = (rows: BacktestRow[], y: number) => rows.find(r => r.snapshot.year === y)!;

describe("backtest snapshots", () => {
  it("measures past growth up to each snapshot, and next years' growth after it", () => {
    const s = year(snapshots([32, 16, 8, 4, 2, 1]), 2023).snapshot;
    expect(s.historicalCAGR).toBeCloseTo(100); // 1 → 8 over 3 years
    expect([s.fwdGrowthY1, s.fwdGrowthY2]).toEqual([100, 100]);
  });
  it("after a loss, past growth ignores what happened later", () => {
    const pastGrowth = (later: number[]) => year(snapshots([...later, -1, 2, 4, 4]), 2023).snapshot.historicalCAGR;
    expect(pastGrowth([1, 1])).toBe(-50); // −100 (held), −50, 0
    expect(pastGrowth([90, 30])).toBe(-50);
  });
  it("includes net debt, except for financial companies", () => {
    expect(year(snapshots([2, 2, 2, 2]), 2024).adjPrice).toBe(24);
    expect(year(snapshots([2, 2, 2, 2], true), 2024).adjPrice).toBe(20);
  });
  it("pays back as the calculator would", () => {
    expect(year(snapshots([2, 2, 2, 2]), 2024).paybackYears).toBe(12);
  });
});

describe("backtest summary", () => {
  it("win rate counts buys that beat the market, out of buys with five years of results", () => {
    const row = (verdict: string, alpha5yr: number | null) => ({ verdict, alpha5yr, paybackYears: 8 }) as BacktestRow;
    const s = computeSummary([row("buy", 5), row("strong_buy", -5), row("spec_buy", 10), row("buy", 2), row("buy", null), row("avoid", 50)])!;
    expect(s).toMatchObject({ totalSnapshots: 6, buySignals: 5, winRate5yr: 75, avgAlpha5yr: 3, avgPayback: 8 });
  });
});
