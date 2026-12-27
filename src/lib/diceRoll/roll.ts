import { matchesTupRange } from "./ranges.ts";
import type { DiceMemory } from "./memory.ts";
import type { TupRangeFilter } from "../types.ts";

export interface RollStats {
  /** Companies matching the market cap / exchange / sector filters. */
  poolSize: number;
  /** How many of those have been checked, across all rolls. */
  checked: number;
  /** Matches the dice have already landed on for these filters. */
  seenMatches: number;
}

export type RollOutcome<T> = { stats: RollStats } & (
  | { kind: "match"; ticker: string; payback: number; data: T }
  | { kind: "paused" }                       // used this roll's request budget; more left to check
  | { kind: "exhausted" }                    // every company checked, no unseen match left
  | { kind: "empty" }                        // no company passes the filters at all
  | { kind: "rate-limited"; retryAfter: number | null }
  | { kind: "api-error" }
  | { kind: "cancelled" }
);

export interface RollOptions<T> {
  pool: string[];
  ranges: TupRangeFilter[];
  memory: DiceMemory;
  /** Payback only, as cheaply as possible. */
  screen: (ticker: string) => Promise<number | null>;
  /** Everything needed to display the stock. */
  load: (ticker: string) => Promise<{ payback: number | null; data: T }>;
  /** Returns the server's retry-after when `err` is a rate limit, undefined otherwise. */
  rateLimitOf: (err: unknown) => { retryAfter: number | null } | undefined;
  isCancelled: () => boolean;
  onProgress?: (stats: RollStats) => void;
  maxChecks: number;
  batchSize: number;
  /** How long to wait before the next batch may be sent. */
  batchDelay: () => number;
  random?: () => number;
}

export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function rollStats(pool: string[], ranges: TupRangeFilter[], memory: DiceMemory): RollStats {
  let checked = 0, seenMatches = 0;
  for (const t of pool) {
    const seen = memory.isSeen(t);
    if (seen || memory.payback(t) !== undefined) checked++;
    if (seen && matchesTupRange(memory.seenPayback(t), ranges)) seenMatches++;
  }
  return { poolSize: pool.length, checked, seenMatches };
}

async function waitUnlessCancelled(ms: number, isCancelled: () => boolean) {
  const until = Date.now() + ms;
  while (Date.now() < until && !isCancelled()) {
    await new Promise(r => setTimeout(r, Math.min(250, until - Date.now())));
  }
}

/**
 * Looks for a random unseen stock whose payback is in range. Stocks already
 * known to match are used first (they cost nothing to find); after that,
 * unchecked stocks are screened in random order until one matches, the pool
 * runs out, or `maxChecks` is spent. Results are remembered, so the next roll
 * continues where this one stopped.
 */
export async function rollForStock<T>(o: RollOptions<T>): Promise<RollOutcome<T>> {
  const { pool, ranges, memory } = o;
  const stats = () => rollStats(pool, ranges, memory);
  const order = shuffle(pool, o.random);
  const isOpenMatch = (t: string) => !memory.isSeen(t) && matchesTupRange(memory.payback(t), ranges);
  let failures = 0, successes = 0;

  if (pool.length === 0) return { kind: "empty", stats: stats() };

  // Load candidates in turn; the first one still in range wins.
  const land = async (tickers: string[]): Promise<RollOutcome<T> | null> => {
    for (const ticker of tickers) {
      if (o.isCancelled()) return { kind: "cancelled", stats: stats() };
      try {
        const { payback, data } = await o.load(ticker);
        if (o.isCancelled()) return { kind: "cancelled", stats: stats() };
        successes++;
        memory.recordPayback(ticker, payback);
        if (payback != null && matchesTupRange(payback, ranges)) {
          memory.markSeen(ticker, payback);
          return { kind: "match", ticker, payback, data, stats: stats() };
        }
      } catch (err) {
        const limited = o.rateLimitOf(err);
        if (limited) return { kind: "rate-limited", retryAfter: limited.retryAfter, stats: stats() };
        failures++;
        memory.recordFailure(ticker);
      }
    }
    return null;
  };

  const instant = await land(order.filter(isOpenMatch));
  if (instant) return instant;

  const unchecked = order.filter(t => !memory.isSeen(t) && memory.payback(t) === undefined);
  const budget = Math.min(o.maxChecks, unchecked.length);

  for (let start = 0; start < budget; start += o.batchSize) {
    await waitUnlessCancelled(o.batchDelay(), o.isCancelled);
    if (o.isCancelled()) return { kind: "cancelled", stats: stats() };
    const batch = unchecked.slice(start, Math.min(start + o.batchSize, budget));
    const results = await Promise.allSettled(batch.map(o.screen));
    if (o.isCancelled()) return { kind: "cancelled", stats: stats() };

    let limited: { retryAfter: number | null } | undefined;
    results.forEach((r, i) => {
      if (r.status === "fulfilled") {
        successes++;
        memory.recordPayback(batch[i], r.value);
        return;
      }
      const hit = o.rateLimitOf(r.reason);
      if (hit) limited = { retryAfter: Math.max(hit.retryAfter ?? 0, limited?.retryAfter ?? 0) || null };
      else { failures++; memory.recordFailure(batch[i]); }
    });
    o.onProgress?.(stats());

    const landed = await land(batch.filter(isOpenMatch));
    if (landed) return landed;
    if (limited) return { kind: "rate-limited", retryAfter: limited.retryAfter, stats: stats() };
    // Nothing but errors for two whole batches: the data provider is down.
    if (successes === 0 && failures >= o.batchSize * 2) break;
  }

  if (successes === 0 && failures > 0) return { kind: "api-error", stats: stats() };
  const final = stats();
  return { kind: final.checked < final.poolSize ? "paused" : "exhausted", stats: final };
}
