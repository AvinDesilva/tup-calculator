import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { lookupTicker, lookupTickerForScreen, unreportedEstimates, deriveShares } from "./api.ts";
import { COMPANIES } from "./realCompanies.fixture.ts";
import type { CompanyData } from "./realCompanies.fixture.ts";
import { stubCompany } from "./fmp.testutil.ts";
import { calcTUP } from "../verdictCard/calcTUP.ts";
import { growthScenarios } from "../verdictCard/growthScenarios.ts";
import { toInputState } from "../verdictCard/toInputState.ts";

// Real figures through the whole path: market data → inputs → payback.
// Expected values come from a separate Python calculation written from the
// methodology page, not from this code. Intel's growth has no dividend in it:
// the last one was paid in August 2024.
const EXPECTED = {
  AAPL: { adj: 348.27, ttm: 9.10, fwd: 9.41, growth: 10.85, stage: "mature_growth", payback: 19, listed: 19 },
  NVDA: { adj: 139.70, ttm: 5.00, fwd: 9.64, growth: 67.59, stage: "high_growth", payback: 6, listed: 6 },
  JPM: { adj: 311.50, ttm: 21.48, fwd: 24.64, growth: 10.14, stage: "high_growth", payback: 10, listed: 10 },
  VZ: { adj: 90.52, ttm: 4.14, fwd: 5.05, growth: 9.44, stage: "mature_stable", payback: 12, listed: 8 },
  PFE: { adj: 36.15, ttm: 1.36, fwd: 3.05, growth: -2.44, stage: "decline", payback: 22, listed: 15 },
  INTC: { adj: 58.80, ttm: -0.05, fwd: 1.49, growth: 10.07, stage: "decline", payback: null, listed: null },
  PLTR: { adj: 205.15, ttm: 0.70, fwd: 1.70, growth: 62.81, stage: "high_growth", payback: 27, listed: 28 },
  MU: { adj: 726.36, ttm: 75.15, fwd: 179.75, growth: 22.20, stage: "high_growth", payback: 4, listed: 4 },
  NTDOY: { adj: 11.42, ttm: 0.59, fwd: 0.55, growth: 5.43, stage: "high_growth", payback: 14, listed: 17 },
};

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime("2026-12-27"); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const quiet = () => {};
const lookup = (c: CompanyData) => { stubCompany(c); return lookupTicker("TEST", quiet); };
/** Verizon with some figures changed. */
const like = (change: Partial<CompanyData>): CompanyData => ({ ...COMPANIES.VZ, ...change });

describe("real companies", () => {
  it.each(Object.entries(EXPECTED))("%s", async (ticker, e) => {
    const data = await lookup(COMPANIES[ticker as keyof typeof COMPANIES]);
    const inp = toInputState(data);
    const r = calcTUP(inp, "standard")!;
    expect({
      adj: +r.adjPrice.toFixed(2), ttm: +data.ttmEPS.toFixed(2), fwd: +data.forwardEPS.toFixed(2),
      stage: data.lifecycleStage, payback: r.payback, listed: calcTUP(inp, "standard", data.currentPrice)!.payback,
    }).toEqual({ ...e, growth: undefined });
    expect(Math.abs(r.gr * 100 - e.growth)).toBeLessThan(0.02);
  });

  it("the stock finder sees the same payback as the calculator", async () => {
    for (const c of Object.values(COMPANIES)) {
      stubCompany(c);
      const screened = toInputState((await lookupTickerForScreen("TEST"))!);
      expect(calcTUP(screened, "standard")).toEqual(calcTUP(toInputState(await lookupTicker("TEST", quiet)), "standard"));
    }
  });

  it("turning into a new year doesn't change any payback", async () => {
    vi.setSystemTime("2027-01-02");
    for (const [ticker, e] of Object.entries(EXPECTED)) {
      const data = await lookup(COMPANIES[ticker as keyof typeof COMPANIES]);
      expect([ticker, calcTUP(toInputState(data), "standard")!.payback]).toEqual([ticker, e.payback]);
    }
  });
});

describe("which forecast years count", () => {
  const years = ["2029-12-31", "2028-12-31", "2027-12-31", "2026-12-31", "2025-12-31"].map(date => ({ date }));
  const first = (reported: string | undefined, now: string) => unreportedEstimates(years, reported, new Date(now))[0]?.date;

  it("starts at the first year without results, soonest first", () => {
    expect(first("2025-12-31", "2026-06-01")).toBe("2026-12-31");
    expect(first("2025-12-31", "2027-02-01")).toBe("2026-12-31"); // ended, not yet reported
    expect(first("2026-12-31", "2027-02-10")).toBe("2027-12-31"); // reported
    expect(unreportedEstimates(years, "2026-12-31", new Date("2027-02-10")).map(e => e.date)).toEqual(["2027-12-31", "2028-12-31", "2029-12-31"]);
  });
  it("allows for year ends that move by a few days", () => {
    expect(first("2026-12-26", "2027-02-10")).toBe("2027-12-31");
  });
  it("doesn't get stuck on an old year when results never arrive", () => {
    expect(first("2023-12-31", "2027-02-10")).toBe("2026-12-31");
  });
  it("goes by today when nothing has been reported", () => {
    expect(first(undefined, "2027-02-10")).toBe("2027-12-31");
  });
});

describe("share count", () => {
  it("is market cap ÷ price, whatever last year's average was", () => {
    expect(deriveShares(1000, 10, 80)).toBe(100);
    expect(deriveShares(1000, 10, 0)).toBe(100);
  });
  it("falls back to the reported count without a market cap or price", () => {
    expect(deriveShares(0, 10, 80)).toBe(80);
    expect(deriveShares(1000, 0, 80)).toBe(80);
  });
});

describe("incomplete or unusual data", () => {
  const forecast = (year: number, epsAvg: number, epsLow = epsAvg, epsHigh = epsAvg) => ({ date: `${year}-12-31`, epsAvg, epsLow, epsHigh });

  it("works out a missing market cap from price × shares", async () => {
    const strip = { marketCap: undefined };
    const data = await lookup(like({ profile: { ...COMPANIES.VZ.profile, ...strip }, quote: { ...COMPANIES.VZ.quote, ...strip } }));
    expect(data.marketCap).toBeCloseTo(51.29 * 4226e6, 0);
  });
  it("gives no payback, rather than one year, when the market cap can't be known", async () => {
    const data = await lookup(like({ profile: { sector: "Technology", currency: "USD" }, quote: {} }));
    const r = calcTUP(toInputState(data), "standard")!;
    expect(r.payback).toBeNull();
    expect(r.paybackNote).toMatch(/Market value/);
  });
  it("counts an expected loss as falling earnings, over the two years together", async () => {
    const data = await lookup(like({ estimates: [forecast(2026, 4), forecast(2027, -1, -2, 2), forecast(2028, 1, -3, 3)] }));
    // 4 → 1 in two years is −50% a year; the low case ends in a loss
    expect([data.fwdGrowthY1, data.fwdGrowthY2]).toEqual([-50, -50]);
    expect([data.fwdGrowthY1Bear, data.fwdGrowthY2Bear]).toEqual([-100, -100]);
    expect(data.fwdGrowthY1Bull).toBe(-50);
    expect(data.fwdGrowthY2Bull).toBe(50);
  });
  it("counts a loss in the second year the same way", async () => {
    const data = await lookup(like({ estimates: [forecast(2026, 4), forecast(2027, 5), forecast(2028, -1)] }));
    expect([data.fwdGrowthY1, data.fwdGrowthY2]).toEqual([-100, -100]);
  });
  it("uses the base forecasts for a low or high case that is missing", async () => {
    const data = await lookup(like({ estimates: [forecast(2026, 4), forecast(2027, 6, 0, 8), forecast(2028, 3, 0, 9)] }));
    const s = growthScenarios(data);
    expect(s.base).toMatchObject({ y1: 50, y2: -50 });
    expect(s.bear).toEqual(s.base);
    expect(s.bull).toMatchObject({ y1: 100, y2: 12.5 });
  });
  it("holds forecast growth to 100% a year", async () => {
    const data = await lookup(like({ estimates: [forecast(2026, 0.05), forecast(2027, 0.5, 0.04, 0.9), forecast(2028, 0.75)] }));
    expect([data.fwdGrowthY1, data.fwdGrowthY2, data.fwdGrowthY1Bull]).toEqual([100, 50, 100]);
    const throughLoss = await lookup(like({ estimates: [forecast(2026, 0.05), forecast(2027, -1), forecast(2028, 5)] }));
    expect([throughLoss.fwdGrowthY1, throughLoss.fwdGrowthY2]).toEqual([100, 100]);
    const revenueOnly = [{ date: "2026-12-31", revenueAvg: 1e9 }, { date: "2027-12-31", revenueAvg: 5e9 }];
    expect((await lookup(like({ estimates: revenueOnly }))).fwdGrowthY1).toBe(100);
  });
  it("treats a zero forecast as missing, not as a collapse", async () => {
    const data = await lookup(like({ estimates: [forecast(2026, 4), forecast(2027, 5), forecast(2028, 0)] }));
    expect(data.fwdGrowthY1).toBe(25);
    expect(data.fwdGrowthY2).toBeNull();
  });
  it("reads each year's growth and the low and high cases off the right figures", async () => {
    const data = await lookup(like({ estimates: [forecast(2028, 6.6, 4, 9), forecast(2026, 4, 3, 5), forecast(2027, 6, 5, 8)] }));
    expect([data.forwardEPS, data.fwdGrowthY1, data.fwdGrowthY2]).toEqual([4, 50, 10]);
    expect([data.fwdGrowthY1Bear, data.fwdGrowthY2Bear]).toEqual([25, -20]);
    expect([data.fwdGrowthY1Bull, data.fwdGrowthY2Bull]).toEqual([100, 12.5]);
  });
  it("spreads two years of forecast growth over two years for the price graph", async () => {
    const data = await lookup(like({ estimates: [forecast(2026, 4, 3, 5), forecast(2027, 6, 5, 8), forecast(2028, 9, 4, 16)] }));
    expect([data.fwdCAGRBear, data.fwdCAGR, data.fwdCAGRBull]).toEqual([0, 50, 100]);
    expect((await lookup(like({ estimates: [forecast(2026, 4), forecast(2027, 5)] }))).fwdCAGR).toBe(25);
  });
  it("gives no growth rate, and says revenue stands in, when this year is expected to be a loss", async () => {
    const withRevenue = (year: number, eps: number, revenueAvg: number) => ({ ...forecast(year, eps), revenueAvg });
    // Hims & Hers, December 2026
    const data = await lookup(like({ estimates: [withRevenue(2026, -0.98, 100), withRevenue(2027, -0.1, 120), withRevenue(2028, 0.13, 150)] }));
    expect(data).toMatchObject({ forwardEPS: -0.98, fwdGrowthY1: 20, fwdGrowthSource: "revenue", fwdCAGR: null, fwdLoss: true });
    expect(Object.values(growthScenarios(data)).map(s => s.loss)).toEqual([true, true, true]);
  });
  it("marks only the cases that end in a loss", async () => {
    const data = await lookup(like({ estimates: [forecast(2026, 4), forecast(2027, 5, -1, 6), forecast(2028, 6, -2, 9)] }));
    expect(data).toMatchObject({ fwdGrowthSource: "earnings", fwdLossBear: true, fwdCAGRBear: null, fwdLoss: false, fwdLossBull: false, fwdCAGRBull: 50 });
  });
  it("without forecasts, assumes 10% more earnings next year and 80% of past growth", async () => {
    const data = await lookup(like({ estimates: [] }));
    expect(data.forwardEPS).toBeCloseTo(data.ttmEPS * 1.1, 3);
    expect(data.analystGrowth).toBeCloseTo(data.historicalGrowth * 0.8, 1);
  });

  // [diluted EPS, newest first] → growth
  const pastGrowth = async (eps: number[]) => (await lookup(like({
    income: eps.map((e, i) => ({ date: `${2025 - i}-12-31`, netIncome: e * 1e9, epsDiluted: e, weightedAverageShsOut: 1e9, weightedAverageShsOutDil: 1e9, revenue: 1e10 })),
  }))).historicalGrowth5yr;
  it("measures past growth over five years", async () => {
    expect(await pastGrowth([32, 16, 8, 4, 2, 1, 1, 1])).toBe(100);
    expect(await pastGrowth([1, 9, 9, 9, 9, 1])).toBe(0);
  });
  it("starts from a later year when the first is a loss or tiny", async () => {
    expect(await pastGrowth([4, 3, 1, 1, 1, -1])).toBeCloseTo(41.42); // 1 → 4 over 4 years
    expect(await pastGrowth([4, 3, 1, 1, 1, 0.01])).toBeCloseTo(41.42);
  });
  it("uses the middle yearly change, held to ±100%, after a loss-making year", async () => {
    expect(await pastGrowth([-1, 2, 1, 2])).toBe(-50); // −100 (held), +100, −50
  });
});
