import { C, signColor } from "../../lib/theme.ts";
import type { BacktestSummary } from "../../lib/backtesting/types.ts";

function Stat({ label, value, color = C.text1 }: { label: string; value: string; color?: string }) {
  return <div className="tile"><span className="label">{label}</span><span className="value" style={{ color }}>{value}</span></div>;
}

export function BacktestSummaryBar({ summary, spyUnavailable }: { summary: BacktestSummary; spyUnavailable: boolean }) {
  const { winRate5yr, avgAlpha5yr, avgPayback } = summary;
  const alpha = spyUnavailable ? null : avgAlpha5yr;
  return (
    <div className="tiles">
      <Stat label="Discounted entries" value={`${summary.buySignals} / ${summary.totalSnapshots}`} color={C.accent} />
      <Stat label="Beat index (5yr)" value={spyUnavailable || winRate5yr == null ? "—" : `${winRate5yr.toFixed(0)}%`} />
      <Stat label="Avg 5yr alpha" value={alpha == null ? "—" : `${alpha > 0 ? "+" : ""}${alpha.toFixed(1)}%`} color={alpha == null ? undefined : signColor(alpha)} />
      <Stat label="Avg payback" value={avgPayback == null ? "—" : `${avgPayback.toFixed(1)} yrs`} />
    </div>
  );
}
