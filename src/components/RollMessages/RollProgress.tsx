import type { RollStats } from "../../lib/diceRoll/roll.ts";
import { count, num } from "./count.ts";

/** How far a pull of the lever has got through the companies that fit. */
export function RollProgress({ phrase, stats }: { phrase: string; stats: RollStats | null }) {
  const pct = stats && stats.poolSize > 0 ? (stats.checked / stats.poolSize) * 100 : 0;
  return (
    <>
      <div className="verdict-name" style={{ color: "var(--amber)" }}>{phrase}</div>
      <div className="verdict-sub">
        {stats ? `Checked ${num(stats.checked)} of ${count(stats.poolSize, "company", "companies")}` : "Finding companies that fit your odds"}
      </div>
      <div className="gauge" aria-hidden="true"><span style={{ width: `${pct}%`, background: "var(--amber)" }} /></div>
    </>
  );
}
