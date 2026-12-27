// What the dice remember between rolls (and page loads):
//   known: payback of every stock already screened, so it is never re-fetched
//   seen:  stocks the dice already landed on, so they are not repeated

const STORAGE_KEY  = "tup_dice_v1";
const KNOWN_TTL_MS = 24 * 60 * 60 * 1000;      // paybacks move with price
const MAX_FAILURES = 2;
const SEEN_TTL_MS  = 7 * 24 * 60 * 60 * 1000;

interface Entry { pb: number | null; at: number }
type EntryMap = Record<string, Entry>;
type Store = Pick<Storage, "getItem" | "setItem">;

function browserStore(): Store | null {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}

function fresh(map: unknown, ttl: number, now: number): Map<string, Entry> {
  const entries = Object.entries((map ?? {}) as EntryMap);
  return new Map(entries.filter(([, e]) => e && typeof e.at === "number" && now - e.at < ttl));
}

export class DiceMemory {
  private known = new Map<string, Entry>();
  private seen = new Map<string, Entry>();
  private failures = new Map<string, number>(); // this visit only
  private store: Store | null;

  constructor(store: Store | null = browserStore(), now = Date.now()) {
    this.store = store;
    try {
      const raw = JSON.parse(store?.getItem(STORAGE_KEY) ?? "{}") as { known?: EntryMap; seen?: EntryMap };
      this.known = fresh(raw.known, KNOWN_TTL_MS, now);
      this.seen  = fresh(raw.seen, SEEN_TTL_MS, now);
    } catch { /* corrupt or blocked storage: start empty */ }
  }

  /** undefined = never screened; null = screened, but has no valid payback. */
  payback(ticker: string): number | null | undefined {
    const entry = this.known.get(ticker);
    if (entry) return entry.pb;
    return (this.failures.get(ticker) ?? 0) >= MAX_FAILURES ? null : undefined;
  }

  /** A stock whose data keeps failing to load is given up on until the next visit. */
  recordFailure(ticker: string) {
    this.failures.set(ticker, (this.failures.get(ticker) ?? 0) + 1);
  }

  recordPayback(ticker: string, pb: number | null) {
    this.known.set(ticker, { pb, at: Date.now() });
  }

  isSeen(ticker: string): boolean { return this.seen.has(ticker); }
  seenPayback(ticker: string): number | null { return this.seen.get(ticker)?.pb ?? null; }

  markSeen(ticker: string, pb: number | null) {
    this.seen.delete(ticker); // re-insert so iteration order stays oldest → newest
    this.seen.set(ticker, { pb, at: Date.now() });
  }

  forgetSeen(tickers: string[]) { tickers.forEach(t => this.seen.delete(t)); }

  /** Most recent first. */
  recentSeen(limit: number): string[] { return [...this.seen.keys()].reverse().slice(0, limit); }

  save() {
    try {
      this.store?.setItem(STORAGE_KEY, JSON.stringify({
        known: Object.fromEntries(this.known),
        seen: Object.fromEntries(this.seen),
      }));
    } catch { /* storage full or blocked: memory still works for this visit */ }
  }
}
