import { describe, it, expect, vi } from "vitest";
import { matchesTupRange } from "./ranges.ts";
import { RequestPacer } from "./pacer.ts";
import { DiceMemory } from "./memory.ts";
import { rollForStock, type RollOptions } from "./roll.ts";
import { suggestBroaderFilters } from "./suggestions.ts";
import type { RollFilters } from "../types.ts";

class RateLimit extends Error {}
class BadStock extends Error {}

/** `paybacks` is the whole market: ticker → payback. */
function setup(paybacks: Record<string, number | null>, overrides: Partial<RollOptions<string>> = {}) {
  const screen = vi.fn(async (t: string) => paybacks[t]);
  const memory = new DiceMemory(null);
  const options: RollOptions<string> = {
    pool: Object.keys(paybacks), ranges: ["10–12"], memory, screen,
    load: async t => ({ payback: paybacks[t], data: `data:${t}` }),
    rateLimitOf: e => e instanceof RateLimit ? { retryAfter: 7 } : undefined,
    isStockError: e => e instanceof BadStock,
    isCancelled: () => false,
    maxChecks: 20, batchSize: 3, batchDelay: () => 0,
    ...overrides,
  };
  return { screen, memory, options, roll: () => rollForStock(options) };
}

const market = (n: number, matches: number[]) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`T${i}`, matches.includes(i) ? 11 : 25]));

const FILTERS: RollFilters = { marketCap: ["Large"], sector: "Technology", exchange: [], indexEtf: "", tupRange: ["10–12"] };

describe("matchesTupRange", () => {
  it("keeps 7 and under out of the 8–9 range", () => {
    expect([3, 7, 8, 9, 10].map(pb => matchesTupRange(pb, ["8–9"]))).toEqual([false, false, true, true, false]);
  });
  it("never matches a missing payback", () => {
    expect(matchesTupRange(null, [])).toBe(false);
    expect(matchesTupRange(undefined, ["15+"])).toBe(false);
  });
});

describe("rollForStock", () => {
  it("finds every match exactly once before reporting the pool exhausted", async () => {
    const { roll, screen } = setup(market(163, [3, 40, 77, 101, 160]));
    const found: string[] = [];
    let outcome = await roll();
    for (let i = 0; i < 40 && outcome.kind !== "exhausted"; i++) {
      if (outcome.kind === "match") found.push(outcome.ticker);
      else expect(outcome.kind).toBe("paused");
      outcome = await roll();
    }
    expect(outcome).toMatchObject({ kind: "exhausted", stats: { poolSize: 163, checked: 163, seenMatches: 5 } });
    expect(found.sort()).toEqual(["T101", "T160", "T3", "T40", "T77"]);
    expect(screen).toHaveBeenCalledTimes(163); // nothing screened twice
  });

  it("pauses at the budget and says how much is left", async () => {
    const { roll } = setup(market(100, []));
    expect(await roll()).toMatchObject({ kind: "paused", stats: { poolSize: 100, checked: 20 } });
    expect(await roll()).toMatchObject({ kind: "paused", stats: { checked: 40 } });
  });

  it("never returns a stock whose full payback is out of range", async () => {
    const { roll } = setup(market(3, [0, 1, 2]), { load: async t => ({ payback: 8, data: t }) });
    expect(await roll()).toMatchObject({ kind: "exhausted", stats: { seenMatches: 0 } });
  });

  it("keeps progress when rate limited", async () => {
    let calls = 0;
    const { roll } = setup(market(30, []), { screen: async () => { if (++calls > 4) throw new RateLimit(); return 25; } });
    expect(await roll()).toMatchObject({ kind: "rate-limited", retryAfter: 7, stats: { checked: 4 } });
  });

  it("reports an outage instead of an empty result", async () => {
    const screen = vi.fn(async () => { throw new Error("502"); });
    const { roll } = setup(market(30, []), { screen });
    expect((await roll()).kind).toBe("api-error");
    expect(screen).toHaveBeenCalledTimes(6);
  });

  it("gives up on a stock that keeps failing so the pool can finish", async () => {
    const { roll } = setup(market(4, []), { screen: async t => { if (t === "T1") throw new Error("bad data"); return 25; } });
    expect((await roll()).kind).toBe("paused");
    await roll();
    expect((await roll()).kind).toBe("exhausted");
  });

  it("doesn't hold an outage against the stocks being checked", async () => {
    let down = true;
    const { roll } = setup(market(5, []), { screen: async () => { if (down) throw new Error("502"); return 25; } });
    for (let i = 0; i < 3; i++) expect((await roll()).kind).toBe("api-error");
    down = false;
    expect(await roll()).toMatchObject({ kind: "exhausted", stats: { checked: 5 } });
  });

  it("doesn't call it an outage when the last stocks have no data", async () => {
    const { roll } = setup(market(4, []), { screen: async () => { throw new BadStock(); } });
    expect((await roll()).kind).toBe("paused");
    expect((await roll()).kind).toBe("exhausted");
  });

  it("gives up on a known match that never loads", async () => {
    const { roll } = setup(market(3, [1]), { load: async () => { throw new Error("timeout"); } });
    expect((await roll()).kind).toBe("paused");
    expect((await roll()).kind).toBe("exhausted");
  });

  it("stops loading known matches when the provider is down", async () => {
    const load = vi.fn(async () => { throw new Error("timeout"); });
    const { roll, memory, options } = setup(market(20, []), { load });
    options.pool.forEach(t => memory.recordPayback(t, 11));
    expect((await roll()).kind).toBe("api-error");
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("stops when cancelled", async () => {
    let cancelled = false;
    const { roll, memory } = setup(market(30, [0, 1, 2]), { isCancelled: () => cancelled, screen: async () => { cancelled = true; return 11; } });
    expect((await roll()).kind).toBe("cancelled");
    expect(memory.recentSeen(5)).toEqual([]);
  });
});

describe("RequestPacer", () => {
  it("allows a burst, then spreads requests so a minute stays within budget", () => {
    const pacer = new RequestPacer(80, 3.5, 0);
    expect(pacer.waitFor(26, 0)).toBe(0);
    pacer.spend(80, 0);
    expect(pacer.waitFor(26, 0)).toBe(7429);
    expect(pacer.waitFor(26, 7429)).toBe(0);
  });
});

describe("DiceMemory", () => {
  it("survives a reload, then expires paybacks after a day and shown stocks after a week", () => {
    const data: Record<string, string> = {};
    const store = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v; } };
    const a = new DiceMemory(store);
    a.recordPayback("AMAT", 8);
    a.markSeen("TEL", 10);
    a.save();
    const day = 24 * 60 * 60 * 1000;
    expect(new DiceMemory(store).payback("AMAT")).toBe(8);
    const later = new DiceMemory(store, Date.now() + 2 * day);
    expect(later.payback("AMAT")).toBeUndefined();
    expect(later.isSeen("TEL")).toBe(true);
    expect(new DiceMemory(store, Date.now() + 8 * day).isSeen("TEL")).toBe(false);
  });
  it("starts empty when storage is corrupt", () => {
    expect(new DiceMemory({ getItem: () => "{oops", setItem: () => {} }).recentSeen(5)).toEqual([]);
  });
});

describe("suggestBroaderFilters", () => {
  const pools = (f: RollFilters) => f.sector === "" ? ["A", "B", "C", "D", "E"] : f.marketCap.includes("Mid") ? ["A", "B", "C"] : ["A", "B"];

  it("offers only changes that add something, naming the filter and the gain", async () => {
    const memory = new DiceMemory(null);
    memory.recordPayback("A", 14);
    memory.recordPayback("B", 25);
    const s = await suggestBroaderFilters(FILTERS, ["A", "B"], memory, async f => pools(f));
    expect(s.map(x => [x.label, x.detail])).toEqual([
      ["Add 13–15 years", "1 found already"],
      ["Add Mid cap", "+1 company"],
      ["All sectors", "+3 companies"],
    ]);
    expect(s[1].filters).toEqual({ ...FILTERS, marketCap: ["Large", "Mid"] });
    expect(FILTERS.marketCap).toEqual(["Large"]);
  });

  it("offers to look beyond the chosen ETF", async () => {
    const s = await suggestBroaderFilters({ ...FILTERS, indexEtf: "QQQ" }, ["A"], new DiceMemory(null), async f => f.indexEtf ? ["A"] : ["A", "B", "C"]);
    expect(s).toEqual([{ label: "Look beyond QQQ", detail: "+2 companies", filters: FILTERS }]);
  });

  it("never pushes the ≤7 range", async () => {
    const memory = new DiceMemory(null);
    memory.recordPayback("A", 5);
    const s = await suggestBroaderFilters({ ...FILTERS, tupRange: ["8–9"] }, ["A"], memory, async () => []);
    expect(s).toEqual([]);
  });

  it("adds US exchanges to a London search instead of replacing it", async () => {
    const s = await suggestBroaderFilters({ ...FILTERS, marketCap: [], sector: "", exchange: ["LSE"] }, ["A"], new DiceMemory(null), async () => ["A", "B"]);
    expect(s.map(x => [x.label, x.filters.exchange])).toEqual([["Add US exchanges", ["LSE", "NYSE", "NASDAQ"]]]);
  });

  it("suggests nothing when no filters are set", async () => {
    const none: RollFilters = { marketCap: [], sector: "", exchange: [], indexEtf: "", tupRange: [] };
    expect(await suggestBroaderFilters(none, ["A"], new DiceMemory(null), async () => ["A", "B"])).toEqual([]);
  });
});
