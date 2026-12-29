import { useMemo, useState } from "react";
import type { DailySearchCount } from "../../lib/api/searchHistory.ts";

interface WatchlistHeroProps {
  displayName: string;
  dailyCounts: DailySearchCount[];
}

const PHRASES = [
  "What's caught your eye today?",
  "Ready to dig into a balance sheet?",
  "Let's hunt for an undervalued name.",
  "Any companies on your mind?",
  "Time to study some earnings.",
  "Spot a bargain in the noise?",
  "Which moats are looking strong?",
  "Let's find a quality compounder.",
  "Anything worth a closer look?",
  "What did the market get wrong?",
];

const WEEKS = 12;
const DAYS_PER_WEEK = 7;

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function cellColor(count: number): string {
  if (count <= 0) return "var(--line)";
  if (count === 1) return "rgba(255,181,46,0.25)";
  if (count <= 3) return "rgba(255,181,46,0.5)";
  if (count <= 5) return "rgba(255,181,46,0.75)";
  return "var(--amber)";
}

/** The player card: a greeting and a punchcard of recent searches. */
export function WatchlistHero({ displayName, dailyCounts }: WatchlistHeroProps) {
  const [phrase] = useState(
    () => PHRASES[Math.floor(Math.random() * PHRASES.length)],
  );

  const { cells, total } = useMemo(() => {
    const countMap = new Map<string, number>();
    let sum = 0;
    for (const d of dailyCounts) {
      countMap.set(d.date, d.count);
      sum += d.count;
    }

    // Anchor the rightmost column on the current week (Saturday end), so today
    // sits in the final column. Walk back WEEKS*DAYS-1 days from that anchor.
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dow = today.getDay(); // 0 = Sunday
    const daysUntilSaturday = (6 - dow + 7) % 7;
    const anchor = new Date(today);
    anchor.setDate(anchor.getDate() + daysUntilSaturday);

    const totalCells = WEEKS * DAYS_PER_WEEK;
    const start = new Date(anchor);
    start.setDate(start.getDate() - (totalCells - 1));

    const result: { date: string; count: number; isFuture: boolean }[] = [];
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = toLocalDateKey(d);
      result.push({
        date: key,
        count: countMap.get(key) ?? 0,
        isFuture: d > today,
      });
    }
    return { cells: result, total: sum };
  }, [dailyCounts]);

  return (
    <div className="ticket">
      <div className="label">Welcome back</div>
      <h2 className="title" style={{ overflowWrap: "anywhere" }}>Hello, <span style={{ color: "var(--amber)" }}>{displayName}</span></h2>
      <p className="prose">{phrase}</p>
      <div
        className="punchcard"
        role="img"
        aria-label={`Search activity: ${total} total searches over the last 12 weeks`}
        style={{ gridTemplateRows: `repeat(${DAYS_PER_WEEK}, auto)` }}
      >
        {cells.map((cell, i) => (
          <div
            key={i}
            title={cell.isFuture ? "" : `${cell.count} on ${cell.date}`}
            style={{ background: cell.isFuture ? "transparent" : cellColor(cell.count) }}
          />
        ))}
      </div>
      <div className="label">{total} {total === 1 ? "search" : "searches"} in the last 12 weeks</div>
    </div>
  );
}
