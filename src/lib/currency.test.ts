import { describe, it, expect } from "vitest";
import { convertStatements, currencySymbol, fallbackRate, listingCurrency, watchlistPrice } from "./currency.ts";

describe("listingCurrency", () => {
  it.each([
    ["GBp", "GBP", 0.01], ["GBX", "GBP", 0.01], ["ZAc", "ZAR", 0.01], ["ILA", "ILS", 0.01],
    ["GBP", "GBP", 1], ["USD", "USD", 1], ["JPY", "JPY", 1],
  ])("%s is %s × %d", (quoted, code, priceUnit) => {
    expect(listingCurrency(quoted, "")).toEqual({ code, priceUnit });
  });

  it("trusts the listing's own currency over the exchange's usual one", () => {
    expect(listingCurrency("USD", "LSE")).toEqual({ code: "USD", priceUnit: 1 });
  });

  it("falls back to the exchange, then USD", () => {
    expect(listingCurrency(undefined, "TSX").code).toBe("CAD");
    expect(listingCurrency(undefined, "???").code).toBe("USD");
  });
});

describe("fallbackRate", () => {
  it("crosses through USD", () => {
    expect(fallbackRate("EUR", "GBP")).toBeCloseTo(1.09 / 1.26, 6);
    expect(fallbackRate("USD", "GBP")).toBeCloseTo(1 / 1.26, 6);
  });
  it("is null for an unknown currency", () => expect(fallbackRate("XYZ", "USD")).toBeNull());
});

describe("convertStatements", () => {
  const rates = { USD: 0.75, GBP: 1 };

  it("converts money but not share counts, years or analyst counts", () => {
    const [row] = convertStatements(
      [{ reportedCurrency: "USD", revenue: 100, epsDiluted: 2, weightedAverageShsOutDil: 50, fiscalYear: 2025, numAnalystsEps: 8 }],
      rates, "USD",
    );
    expect(row).toMatchObject({ revenue: 75, epsDiluted: 1.5, weightedAverageShsOutDil: 50, fiscalYear: 2025, numAnalystsEps: 8 });
  });

  it("gives each row its own currency's rate and drops rows with none", () => {
    const rows = convertStatements(
      [{ reportedCurrency: "USD", revenue: 100 }, { reportedCurrency: "GBP", revenue: 100 }, { reportedCurrency: "XYZ", revenue: 100 }],
      rates, "USD",
    );
    expect(rows.map(r => r.revenue)).toEqual([75, 100]);
  });

  it("handles a missing or malformed response", () => {
    expect(convertStatements(null, rates, "USD")).toEqual([]);
    expect(convertStatements({} as never, rates, "USD")).toEqual([]);
  });
});

describe("display", () => {
  it("uses symbols where there is one", () => {
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("GBP")).toBe("£");
    expect(currencySymbol("DKK")).toBe("DKK ");
  });

  it("doesn't guess a currency for old foreign watchlist items", () => {
    expect(watchlistPrice(38.36, "GBP", "SHEL.L")).toBe("£38.36");
    expect(watchlistPrice(3836, null, "SHEL.L")).toBe("3836.00");
    expect(watchlistPrice(190, null, "AAPL")).toBe("$190.00");
    expect(watchlistPrice(500, null, "BRK.B")).toBe("$500.00");
  });
});
