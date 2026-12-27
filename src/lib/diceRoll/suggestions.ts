import { matchesTupRange, TUP_RANGE_ORDER } from "./ranges.ts";
import type { DiceMemory } from "./memory.ts";
import type { MarketCapTier, RollFilters } from "../types.ts";

export interface RollSuggestion {
  label: string;
  /** What the change adds, e.g. "4 found already" or "+320 companies". */
  detail: string;
  filters: RollFilters;
}

const CAP_ORDER: MarketCapTier[] = ["Micro", "Small", "Mid", "Large"];
const MAX_SUGGESTIONS = 4;

/** Unselected values directly next to a selected one. */
function neighbours<T>(order: T[], selected: T[]): T[] {
  return order.filter((v, i) =>
    !selected.includes(v) &&
    ((i > 0 && selected.includes(order[i - 1])) || (i < order.length - 1 && selected.includes(order[i + 1]))));
}

/**
 * Ways to loosen the filters the user actually set, one filter at a time and
 * only when it really adds companies. TUP ranges come first because their
 * matches have been found already. ≤7 is never suggested: growth that fast
 * rarely lasts, so those companies are seldom strong ones.
 */
export async function suggestBroaderFilters(
  filters: RollFilters,
  pool: string[],
  memory: DiceMemory,
  fetchPool: (f: RollFilters) => Promise<string[]>,
): Promise<RollSuggestion[]> {
  const openMatches = (ranges: RollFilters["tupRange"]) =>
    pool.filter(t => !memory.isSeen(t) && matchesTupRange(memory.payback(t), ranges)).length;

  const current = openMatches(filters.tupRange);
  const byRange: RollSuggestion[] = neighbours(TUP_RANGE_ORDER, filters.tupRange)
    .filter(range => range !== "≤7")
    .map(range => {
      const next = { ...filters, tupRange: [...filters.tupRange, range] };
      return { range, next, gain: openMatches(next.tupRange) - current };
    })
    .filter(s => s.gain > 0)
    .sort((a, b) => b.gain - a.gain)
    .map(s => ({ label: `Add ${s.range} years`, detail: `${s.gain} found already`, filters: s.next }));

  const wider: Array<{ label: string; filters: RollFilters }> = neighbours(CAP_ORDER, filters.marketCap)
    .map(cap => ({ label: `Add ${cap} cap`, filters: { ...filters, marketCap: [...filters.marketCap, cap] } }));
  if (filters.indexEtf) {
    // First, because a fund is usually the narrowest filter
    wider.unshift({ label: `Look beyond ${filters.indexEtf}`, filters: { ...filters, indexEtf: "" } });
  }
  if (filters.exchange.some(e => e === "LSE" || e === "TSX")) {
    // An empty list means US only, which would drop the chosen exchange
    wider.push({ label: "Add US exchanges", filters: { ...filters, exchange: [...new Set([...filters.exchange, "NYSE" as const, "NASDAQ" as const])] } });
  } else if (filters.exchange.length > 0) {
    wider.push({ label: "All US exchanges", filters: { ...filters, exchange: [] } });
  }
  if (filters.sector) {
    wider.push({ label: "All sectors", filters: { ...filters, sector: "" } });
  }

  // One pool at a time: the server allows 20 concurrent requests, and the user
  // may already be rolling again.
  const inPool = new Set(pool);
  const byPool: RollSuggestion[] = [];
  for (const s of wider) {
    if (byRange.length + byPool.length >= MAX_SUGGESTIONS) break;
    try {
      const gain = (await fetchPool(s.filters)).filter(t => !inPool.has(t)).length;
      if (gain > 0) byPool.push({ ...s, detail: `+${gain.toLocaleString("en-US")} ${gain === 1 ? "company" : "companies"}` });
    } catch {
      byPool.push({ ...s, detail: "" }); // still a valid way to widen, just without a count
    }
  }

  return [...byRange, ...byPool].slice(0, MAX_SUGGESTIONS);
}
