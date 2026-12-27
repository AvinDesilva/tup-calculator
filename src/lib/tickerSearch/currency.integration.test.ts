import { describe, it, expect, vi, afterEach } from "vitest";
import { lookupTicker } from "./api.ts";

// Drives the whole fetch → convert → derive path for listings whose price,
// market cap and accounts come in different currencies or units.
// Company figures are rounded from FMP responses of December 2026.

interface Listing {
  profile: object;
  quote: object;
  balance: object[];
  income: object[];
  estimates?: object[];
  dividends?: object[];
  prices?: { date: string; close: number }[];
  fx?: Record<string, number>;
}

function mockListing(l: Listing) {
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL) => {
    const u = String(url);
    const symbol = u.match(/symbol=([^&]+)/)?.[1] ?? "";
    let data: unknown = [];
    if (u.includes("/historical-price")) data = { priceHistory: l.prices ?? [] };
    else if (u.includes("/profile")) data = [l.profile];
    else if (u.includes("/balance-sheet")) data = l.balance;
    else if (u.includes("/income-statement")) data = l.income;
    else if (u.includes("/analyst-estimates")) data = l.estimates ?? [];
    else if (u.includes("/dividends")) data = l.dividends ?? [];
    else if (u.includes("/quote") && /^[A-Z]{6}$/.test(symbol)) data = l.fx?.[symbol] ? [{ price: l.fx[symbol] }] : [];
    else if (u.includes("/quote")) data = [l.quote];
    return { ok: true, status: 200, json: async () => data, text: async () => "", headers: { get: () => null } } as unknown as Response;
  }));
}

afterEach(() => vi.unstubAllGlobals());

const adjPrice = (d: { marketCap: number; debt: number; cash: number; shares: number }) =>
  (d.marketCap + d.debt - d.cash) / d.shares;

describe("lookupTicker currency handling", () => {
  it("London listing: pence price, sterling market cap, USD accounts", async () => {
    mockListing({
      profile: { companyName: "Shell plc", exchange: "LSE", currency: "GBp", country: "GB", marketCap: 215.0e9, price: 3836, lastDividend: 116.04 },
      quote: { price: 3836, priceAvg200: 3200, marketCap: 215.0e9 },
      balance: [{ reportedCurrency: "USD", totalDebt: 80e9, cashAndShortTermInvestments: 40e9 }],
      income: [
        { reportedCurrency: "USD", revenue: 266.9e9, netIncome: 17.84e9, epsDiluted: 3.0, weightedAverageShsOut: 5.891e9, weightedAverageShsOutDil: 5.949e9 },
        { reportedCurrency: "USD", revenue: 284e9, netIncome: 16.1e9, epsDiluted: 2.53, weightedAverageShsOut: 6.3e9, weightedAverageShsOutDil: 6.36e9 },
      ],
      estimates: [{ date: "2099-12-31", epsAvg: 4, revenueAvg: 300e9 }],
      prices: [{ date: "2026-12-01", close: 3800 }],
      fx: { USDGBP: 0.75 },
    });
    const d = await lookupTicker("SHEL.L", () => {});
    expect(d.currency).toBe("GBP");
    expect(d.currentPrice).toBeCloseTo(38.36);
    expect(d.sma200).toBeCloseTo(32);
    expect(d.priceHistory[0].close).toBeCloseTo(38);
    expect(d.debt).toBeCloseTo(60e9, -3);
    expect(d.ttmEPS).toBeCloseTo((17.84e9 * 0.75) / (215.0e9 / 38.36), 4);
    expect(d.forwardEPS).toBeCloseTo(3);
    // £215.0B + £60B − £30B over 5.605B shares: close to the £38.36 price, not to 3,836
    expect(adjPrice(d)).toBeCloseTo(43.71, 2);
    // Dividend and price are both in pence, so the yield needs no conversion
    expect(d.dividendYield).toBeCloseTo((116.04 / 3836) * 100, 1);
    expect(d.isConverted).toBe(true);
  });

  it("US-listed ADR with foreign accounts", async () => {
    mockListing({
      profile: { companyName: "TSMC", exchange: "NYSE", currency: "USD", country: "TW", marketCap: 1805.5e9, price: 348.11 },
      quote: { price: 348.11, marketCap: 1805.5e9 },
      balance: [{ reportedCurrency: "TWD", totalDebt: 1000e9, cashAndShortTermInvestments: 3000e9 }],
      income: [{ reportedCurrency: "TWD", revenue: 3809e9, netIncome: 1697.6e9, epsDiluted: 331.25, weightedAverageShsOut: 5.186e9, weightedAverageShsOutDil: 5.186e9 }],
      estimates: [{ date: "2099-12-31", epsAvg: 564.93 }],
      fx: { TWDUSD: 0.030269 },
    });
    const d = await lookupTicker("TSM", () => {});
    expect(d.currency).toBe("USD");
    expect(d.ttmEPS).toBeCloseTo((1697.6e9 / 5.186e9) * 0.030269, 2);
    expect(d.forwardEPS).toBeCloseTo(564.93 * 0.030269, 2);
  });

  it("ADR that really reports in USD is left alone, whatever its home country", async () => {
    mockListing({
      profile: { companyName: "BHP", exchange: "NYSE", currency: "USD", country: "AU", marketCap: 150e9, price: 60 },
      quote: { price: 60, marketCap: 150e9 },
      balance: [{ reportedCurrency: "USD", totalDebt: 20e9, cashAndShortTermInvestments: 10e9 }],
      income: [{ reportedCurrency: "USD", revenue: 55e9, netIncome: 10e9, epsDiluted: 4, weightedAverageShsOut: 2.5e9, weightedAverageShsOutDil: 2.5e9 }],
    });
    const d = await lookupTicker("BHP", () => {});
    expect(d.isConverted).toBe(false);
    expect(d.debt).toBe(20e9);
    expect(d.ttmEPS).toBeCloseTo(4);
  });

  it("converts through USD when there is no direct pair", async () => {
    mockListing({
      profile: { companyName: "Cross", exchange: "SIX", currency: "CHF", marketCap: 10e9, price: 100 },
      quote: { price: 100, marketCap: 10e9 },
      balance: [],
      income: [{ reportedCurrency: "SEK", revenue: 10e9, netIncome: 1e9, epsDiluted: 10, weightedAverageShsOut: 100e6, weightedAverageShsOutDil: 100e6 }],
      fx: { SEKUSD: 0.1, USDCHF: 0.8 },
    });
    const d = await lookupTicker("CROSS.SW", () => {});
    expect(d.ttmEPS).toBeCloseTo(0.8);
  });

  it("warns instead of guessing when no rate exists", async () => {
    mockListing({
      profile: { companyName: "Odd", exchange: "NYSE", currency: "USD", marketCap: 1e9, price: 10 },
      quote: { price: 10, marketCap: 1e9 },
      balance: [],
      income: [{ reportedCurrency: "XYZ", revenue: 1e9, netIncome: 1e8, epsDiluted: 1, weightedAverageShsOut: 1e8, weightedAverageShsOutDil: 1e8 }],
    });
    const d = await lookupTicker("ODD", () => {});
    expect(d.isConverted).toBe(false);
    expect(d.currencyMismatchWarning).toContain("XYZ");
  });

  it("a mid-history switch of reporting currency doesn't show up as growth", async () => {
    // Flat earnings of £1.00 a share; the latest two years are reported in USD
    const row = (ccy: string, eps: number) => ({
      reportedCurrency: ccy, revenue: eps * 10e8, netIncome: eps * 1e8, epsDiluted: eps, weightedAverageShsOut: 1e8, weightedAverageShsOutDil: 1e8,
    });
    mockListing({
      profile: { companyName: "Switcher", exchange: "NYSE", currency: "USD", marketCap: 2e9, price: 20 },
      quote: { price: 20, marketCap: 2e9 },
      balance: [],
      income: [row("USD", 1.25), row("USD", 1.25), row("GBP", 1), row("GBP", 1), row("GBP", 1)],
      fx: { GBPUSD: 1.25 },
    });
    const d = await lookupTicker("SWCH", () => {});
    expect(d.historicalGrowth).toBeCloseTo(0);
    expect(d.incomeHistory.map(r => r.epsDiluted)).toEqual([1.25, 1.25, 1.25, 1.25, 1.25]);
  });
});
