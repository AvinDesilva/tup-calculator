import type { DiceStatusState } from "../../hooks/useTickerFetch.types.ts";
import type { RollFilters, TupRangeFilter } from "../../lib/types.ts";
import type { RollStats } from "../../lib/diceRoll/roll.ts";
import { Glass, PixelIcon } from "../Machine";
import { count, num } from "./count.ts";

type Advice = Extract<DiceStatusState, { kind: "paused" | "exhausted" | "empty" }>;

interface RollTicketProps {
  status: Advice;
  ranges: TupRangeFilter[];
  onKeepLooking: () => void;
  onReplay: () => void;
  onSuggestion: (f: RollFilters) => void;
  onClose: () => void;
}

function headline(kind: Advice["kind"], stats: RollStats, ranges: TupRangeFilter[]): [string, string] {
  const companies = count(stats.poolSize, "company", "companies");
  if (kind === "empty") return ["No companies fit these odds", ""];
  if (kind === "paused") {
    return ["No new match yet", `Checked ${num(stats.checked)} of the ${companies} that fit your odds.`];
  }
  if (stats.seenMatches > 0) {
    return [
      stats.seenMatches === 1 ? "You've seen the only match" : `You've seen all ${num(stats.seenMatches)} matches`,
      `Checked every company that fits your odds: ${num(stats.poolSize)} in all.`,
    ];
  }
  const target = ranges.length > 0 ? `a payback of ${ranges.join(" or ")} years` : "a usable payback";
  return ["No matches for these odds", `Checked ${companies}. None had ${target}.`];
}

/** Printed when a pull ends without a stock: what was checked and what to try next. */
export function RollTicket({ status, ranges, onKeepLooking, onReplay, onSuggestion, onClose }: RollTicketProps) {
  const [title, detail] = headline(status.kind, status.stats, ranges);
  const { suggestions } = status;
  return (
    <section className="sheet" aria-label="Lever result">
      <div className="sheet-bar">
        <h2>No payout</h2>
        <button type="button" className="key" onClick={onClose} aria-label="Close message"><PixelIcon name="close" /></button>
      </div>
      <Glass label="Ticket">
        <div role="status" className="ticket">
          <PixelIcon name="question" size={36} color="var(--amber)" />
          <h3 className="title">{title}</h3>
          {detail && <p className="prose">{detail}</p>}
          {status.kind === "paused" && <button type="button" className="key" data-tone="go" onClick={onKeepLooking}>Keep looking</button>}
          {status.kind === "exhausted" && status.stats.seenMatches > 0 && <button type="button" className="key" data-tone="go" onClick={onReplay}>Show them again</button>}
          {suggestions && suggestions.length > 0 && (
            <>
              <div className="label">{status.kind === "paused" ? "Or widen your search" : "Widen your search"}</div>
              <div className="ticket-keys">
                {suggestions.map(s => (
                  <button key={s.label} type="button" className="key" onClick={() => onSuggestion(s.filters)}>
                    {s.label}{s.detail && <em>{s.detail}</em>}
                  </button>
                ))}
              </div>
            </>
          )}
          {suggestions?.length === 0 && status.kind !== "paused" && (
            <p className="prose">Try different payback years or reset your odds to see more companies.</p>
          )}
        </div>
      </Glass>
    </section>
  );
}
