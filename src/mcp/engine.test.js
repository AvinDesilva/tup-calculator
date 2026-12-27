import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { COMPANIES } from "../lib/tickerSearch/realCompanies.fixture.ts";
import { stubCompany } from "../lib/tickerSearch/fmp.testutil.ts";
import { lookupTicker } from "../lib/tickerSearch/api.ts";
import { calcTUP } from "../lib/verdictCard/calcTUP.ts";
import { toInputState } from "../lib/verdictCard/toInputState.ts";
import { buildMcpEngine } from "../../scripts/build-mcp.mjs";

const require = createRequire(import.meta.url);
const engine = require("../../server/mcp/engine.cjs");
const { formatTUPResult } = require("../../server/mcp/format.js");

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime("2026-12-27"); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("MCP server", () => {
  it("has an up-to-date copy of the calculator (if not: npm run build:mcp)", async () => {
    const committed = readFileSync(new URL("../../server/mcp/engine.cjs", import.meta.url), "utf8");
    expect(committed === await buildMcpEngine()).toBe(true);
  });

  it.each(Object.entries(COMPANIES))("gives the same answer as the site for %s", async (ticker, c) => {
    stubCompany(c);
    const { data, result } = await engine.analyzeStock(ticker, "key");
    const urls = vi.mocked(fetch).mock.calls.map(call => String(call[0]));
    expect(urls.filter(u => !u.includes("historical-price")).every(u => /^https:\/\/financialmodelingprep\.com\/stable\/.*&apikey=key$/.test(u))).toBe(true);
    expect(urls.some(u => u.includes("historical-price"))).toBe(false);

    const site = calcTUP(toInputState(await lookupTicker(ticker, () => {})), "standard");
    expect(result).toEqual(site);
    expect(data.ttmEPS).not.toBe(0);
  });

  it("converts foreign accounts and pence prices, and reports in the listing's currency", async () => {
    const c = COMPANIES.VZ;
    const usd = { ...c, profile: { ...c.profile, currency: "GBp", exchange: "LSE", marketCap: 200e9 }, quote: { price: 5000, priceAvg200: 4500 } };
    stubCompany(usd);
    const answer = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async url => /symbol=USDGBP/.test(String(url)) ? new Response('[{"price":0.8}]') : answer(url));
    const { data, result } = await engine.analyzeStock("TEST.L", "key");
    expect(data).toMatchObject({ currency: "GBP", currentPrice: 50, isConverted: true });
    expect(data.forwardEPS).toBeCloseTo(5.04852 * 0.8, 3);
    expect(data.ttmEPS).toBeCloseTo((17174 * 0.8) / 4000, 3);
    const text = formatTUPResult(data, result);
    expect(text).toContain("Current Price: £50.00");
    expect(text).toContain("USD to GBP");
    expect(text).not.toContain("$");
  });

  it("explains a plan that doesn't cover the stock", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 402 })));
    await expect(engine.analyzeStock("X", "key")).rejects.toThrow(/plan/);
  });
});
