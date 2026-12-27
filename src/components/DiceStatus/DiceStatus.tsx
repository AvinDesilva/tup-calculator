import type React from "react";
import { C } from "../../lib/theme.ts";
import type { DiceStatusState } from "../../hooks/useTickerFetch.types.ts";
import type { RollFilters, TupRangeFilter } from "../../lib/types.ts";
import type { RollStats } from "../../lib/diceRoll/roll.ts";

interface DiceStatusProps {
  status: DiceStatusState;
  ranges: TupRangeFilter[];
  onKeepLooking: () => void;
  onReplay: () => void;
  onSuggestion: (f: RollFilters) => void;
  onRevisit: (ticker: string) => void;
}

const num = (n: number) => n.toLocaleString("en-US");
const count = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;

const buttonStyle: React.CSSProperties = {
  minHeight: "40px",
  padding: "6px 14px",
  background: "transparent",
  border: "1px solid rgba(255,255,255,0.25)",
  borderRadius: "3px",
  color: C.text1,
  fontFamily: C.body,
  fontSize: "13px",
  cursor: "pointer",
};
const primaryStyle: React.CSSProperties = { ...buttonStyle, borderColor: C.accent, color: C.accent, fontWeight: 700 };
const rowStyle: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "center", alignItems: "center" };

function ProgressLine({ stats }: { stats: RollStats | null }) {
  const pct = stats && stats.poolSize > 0 ? (stats.checked / stats.poolSize) * 100 : 0;
  return (
    <div style={{ maxWidth: "320px", margin: "0 auto" }}>
      <div>{stats ? `Checked ${num(stats.checked)} of ${count(stats.poolSize, "company", "companies")}` : "Finding companies that fit your filters"}</div>
      <div aria-hidden="true" style={{ height: "2px", marginTop: "8px", background: C.border }}>
        <div style={{ height: "100%", width: `${pct}%`, background: C.accent, transition: "width 0.3s" }} />
      </div>
    </div>
  );
}

function headline(kind: "paused" | "exhausted" | "empty", stats: RollStats, ranges: TupRangeFilter[]): [string, string] {
  const companies = count(stats.poolSize, "company", "companies");
  if (kind === "empty") return ["No companies fit these filters", ""];
  if (kind === "paused") {
    return ["No new match yet", `Checked ${num(stats.checked)} of the ${companies} that fit your filters.`];
  }
  if (stats.seenMatches > 0) {
    return [
      stats.seenMatches === 1 ? "You've seen the only match" : `You've seen all ${num(stats.seenMatches)} matches`,
      `Checked every company that fits your filters: ${num(stats.poolSize)} in all.`,
    ];
  }
  const target = ranges.length > 0 ? `a payback of ${ranges.join(" or ")} years` : "a usable payback";
  return ["No matches for these filters", `Checked ${companies}. None had ${target}.`];
}

export function DiceStatus({ status, ranges, onKeepLooking, onReplay, onSuggestion, onRevisit }: DiceStatusProps) {
  const wrap: React.CSSProperties = { padding: "14px 12px 4px", fontSize: "13px", lineHeight: 1.5, color: C.text2, textAlign: "center" };

  if (status.kind === "rolling") {
    return <div style={wrap}><ProgressLine stats={status.stats} /></div>;
  }

  if (status.kind === "match") {
    const { stats, recent } = status;
    const left = stats.poolSize - stats.checked;
    const earlier = recent.slice(1); // the first is the stock on screen
    return (
      <div style={wrap}>
        <div>
          {count(stats.seenMatches, "match", "matches")} so far, {left > 0 ? `${count(left, "company", "companies")} left to explore` : "every company checked"}
        </div>
        {earlier.length > 0 && (
          <div style={{ ...rowStyle, marginTop: "8px" }}>
            <span>Earlier rolls</span>
            {earlier.map(t => (
              <button key={t} onClick={() => onRevisit(t)} aria-label={`Go back to ${t}`} style={{ ...buttonStyle, padding: "6px 10px", fontFamily: C.mono, fontSize: "12px" }}>{t}</button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const [title, detail] = headline(status.kind, status.stats, ranges);
  const { suggestions } = status;
  return (
    <div role="status" style={wrap}>
      <div style={{ color: C.text1, fontSize: "16px", fontWeight: 700 }}>{title}</div>
      {detail && <div>{detail}</div>}
      {(status.kind === "paused" || status.stats.seenMatches > 0) && (
        <div style={{ ...rowStyle, marginTop: "12px" }}>
          {status.kind === "paused" && <button onClick={onKeepLooking} style={primaryStyle}>Keep looking</button>}
          {status.kind === "exhausted" && <button onClick={onReplay} style={primaryStyle}>Show them again</button>}
        </div>
      )}
      {suggestions && suggestions.length > 0 && (
        <>
          <div style={{ margin: "14px 0 8px" }}>{status.kind === "paused" ? "Or widen your search" : "Widen your search"}</div>
          <div style={rowStyle}>
            {suggestions.map(s => (
              <button key={s.label} onClick={() => onSuggestion(s.filters)} style={buttonStyle}>
                {s.label}{s.detail && <span style={{ color: C.accentAlt }}> {s.detail}</span>}
              </button>
            ))}
          </div>
        </>
      )}
      {suggestions?.length === 0 && status.kind !== "paused" && (
        <div style={{ marginTop: "8px" }}>Try a different TUP range or reset your filters to see more companies.</div>
      )}
    </div>
  );
}
