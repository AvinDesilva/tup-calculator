import { describe, it, expect, vi, afterEach } from "vitest";
import { fetchFilteredPool, lookupTickerForScreen, lookupTicker } from "./api.ts";
import type { RollFilters } from "../types.ts";

const res = (data: unknown) => ({ ok: true, status: 200, json: async () => data, text: async () => "", headers: { get: () => null } }) as unknown as Response;
const filters = (f: Partial<RollFilters>): RollFilters => ({ marketCap: [], sector: "", exchange: [], indexEtf: "", tupRange: [], ...f });

afterEach(() => vi.unstubAllGlobals());

function stub(route: (url: string) => unknown) {
  const mock = vi.fn(async (url: string) => res(route(String(url))));
  vi.stubGlobal("fetch", mock);
  return mock;
}

describe("fetchFilteredPool", () => {
  it("queries each US exchange separately, without funds, so the row cap isn't wasted", async () => {
    const mock = stub(u => u.includes("NYSE") ? [{ symbol: "KO" }, { symbol: "TRTN-PA" }, { symbol: "BRK-B" }] : u.includes("NASDAQ") ? [{ symbol: "AAPL" }, { symbol: "QQQ", isEtf: true }] : []);
    expect(await fetchFilteredPool(filters({}))).toEqual(["KO", "BRK-B", "AAPL"]);
    expect(mock).toHaveBeenCalledTimes(3);
    expect(mock.mock.calls.every(([u]) => u.includes("isEtf=false") && u.includes("isFund=false"))).toBe(true);
  });

  it("returns London and Toronto listings", async () => {
    stub(u => u.includes("LSE&country=GB") ? [{ symbol: "TSCO.L" }] : u.includes("TSX&country=CA") ? [{ symbol: "RY.TO" }] : u.includes("TSXV&country=CA") ? [{ symbol: "PNG.V" }, { symbol: "SHK-P.V" }] : []);
    expect(await fetchFilteredPool(filters({ exchange: ["LSE"] }))).toEqual(["TSCO.L"]);
    expect(await fetchFilteredPool(filters({ exchange: ["TSX"] }))).toEqual(["RY.TO", "PNG.V"]);
  });

  it("drops companies between non-adjacent market cap tiers and leaves the filters untouched", async () => {
    stub(u => u.includes("NYSE") ? [{ symbol: "BIG", marketCap: 5e10 }, { symbol: "MID", marketCap: 5e9 }, { symbol: "TINY", marketCap: 1e8 }] : []);
    const f = filters({ marketCap: ["Micro", "Large"], exchange: ["NYSE", "NASDAQ"] });
    expect(await fetchFilteredPool(f)).toEqual(["BIG", "TINY"]);
    expect(f.exchange).toEqual(["NYSE", "NASDAQ"]);
    expect(f.marketCap).toEqual(["Micro", "Large"]);
  });
});

describe("fetchFilteredPool with an ETF", () => {
  const market = (u: string) => {
    if (u.includes("sp500-constituent")) return [{ symbol: "BRK.B", sector: "Financial Services" }, { symbol: "MSFT", sector: "Technology" }, { symbol: "LIN", sector: "Basic Materials" }];
    if (u.includes("NYSE")) return [{ symbol: "BRK-B", country: "US" }, { symbol: "TSM", country: "TW" }];
    if (u.includes("NASDAQ")) return [{ symbol: "MSFT", country: "US" }, { symbol: "LIN", country: "GB" }, { symbol: "TINY", country: "US" }];
    return [];
  };

  it("keeps only the fund's companies, on top of the other filters", async () => {
    const mock = stub(market);
    expect(await fetchFilteredPool(filters({ indexEtf: "SPY" }))).toEqual(["BRK-B", "MSFT", "LIN"]);
    expect(await fetchFilteredPool(filters({ indexEtf: "XLK" }))).toEqual(["MSFT"]);
    expect(await fetchFilteredPool(filters({ indexEtf: "SPY", sector: "Energy", exchange: ["NYSE"] }))).toEqual(["BRK-B"]);
    expect(mock.mock.calls.some(([u]) => u.includes("sector=Energy"))).toBe(true);
  });

  it("treats VTI as US companies plus index members based abroad", async () => {
    stub(market);
    expect(await fetchFilteredPool(filters({ indexEtf: "VTI" }))).toEqual(["BRK-B", "MSFT", "LIN", "TINY"]);
  });

  it("refuses an unsupported fund instead of ignoring it", async () => {
    const mock = stub(market);
    await expect(fetchFilteredPool(filters({ indexEtf: "ARKK" }))).rejects.toThrow("ARKK isn't a supported ETF");
    expect(mock).not.toHaveBeenCalled();
  });

  it("reports a missing member list as an error and retries next time", async () => {
    stub(u => u.includes("dowjones") ? [] : market(u));
    await expect(fetchFilteredPool(filters({ indexEtf: "DIA" }))).rejects.toThrow("Unable to load");
    stub(u => u.includes("dowjones") ? [{ symbol: "MSFT" }] : market(u));
    expect(await fetchFilteredPool(filters({ indexEtf: "DIA" }))).toEqual(["MSFT"]);
  });
});

describe("lookupTickerForScreen", () => {
  const route = (ni: number, eps: number) => (u: string) => {
    if (u.includes("/income-statement")) return [ni, ni * 0.9, ni * 0.8].map(n => ({ revenue: 1e9, netIncome: n, weightedAverageShsOutDil: 1e8 }));
    if (u.includes("/analyst-estimates")) return [1, 2, 3].map(y => ({ date: `${new Date().getFullYear() + y}-01-01`, epsAvg: eps * 1.1 ** y }));
    if (u.includes("/profile")) return [{ companyName: "Co", marketCap: 1e10, price: 100, exchange: "NYSE", currency: "USD" }];
    if (u.includes("/quote")) return [{ price: 100, marketCap: 1e10 }];
    if (u.includes("/historical-price")) return { priceHistory: [] };
    return [];
  };

  it("rejects a company that can never pay back after two requests", async () => {
    const mock = stub(route(-1e8, -1));
    expect(await lookupTickerForScreen("LOSS")).toBeNull();
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("keeps a loss-making company that analysts expect to turn profitable", async () => {
    stub(route(-1e8, 4));
    expect(await lookupTickerForScreen("TURN")).not.toBeNull();
  });

  it("fails, rather than reporting no earnings, when estimates hit a server error", async () => {
    const ok = route(-1e8, 4);
    vi.stubGlobal("fetch", vi.fn(async (u: string) => u.includes("/analyst-estimates") ? { ...res([]), ok: false, status: 502 } : res(ok(u))));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(lookupTickerForScreen("TURN")).rejects.toThrow("502");
  });

  it("yields the same calculator inputs as the full lookup, with fewer requests", async () => {
    const mock = stub(route(5e8, 5.5));
    const screened = await lookupTickerForScreen("GOOD");
    expect(mock).toHaveBeenCalledTimes(6);
    expect(screened).toEqual(await lookupTicker("GOOD", () => {}));
  });
});
