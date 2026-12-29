import { Table } from "../../Table";
import type { YearByYearBreakdownProps } from "./YearByYearBreakdown.types.ts";

export function YearByYearBreakdown({
  decayMode, onDecayModeToggle, result, growthOverrides, onGrowthChange, onShowGrowthLimit,
}: YearByYearBreakdownProps) {
  return (
    <div className="graph">
      <div className="row" style={{ borderBottom: 0, padding: 0 }}>
        <h3 className="label">Growth fade</h3>
        <div className="bank" role="group" aria-label="How growth fades">
          <button type="button" aria-pressed={decayMode === "ff"} aria-label="Toggle fixed friction decay" title="Fixed friction" onClick={() => onDecayModeToggle("ff")}>FF</button>
          <button type="button" aria-pressed={decayMode === "vdr"} aria-label="Toggle variable decay rate" title="Variable decay rate" onClick={() => onDecayModeToggle("vdr")}>VDR</button>
        </div>
      </div>
      <Table result={result} growthOverrides={growthOverrides} onGrowthChange={onGrowthChange} />
      {result?.growthLimit && !result.paybackNote && (
        <p className="fine">
          Earnings growth is held to 30% a year after year 1. Without this limit, payback would
          be {result.growthLimit.paybackWithout ?? "30+"} years.{" "}
          <button type="button" className="link" onClick={onShowGrowthLimit}>Why there&apos;s a limit</button>
        </p>
      )}
    </div>
  );
}
