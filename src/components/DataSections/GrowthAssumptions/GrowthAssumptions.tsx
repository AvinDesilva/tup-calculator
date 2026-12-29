import { useMoney } from "../../../contexts/CurrencyContext.ts";
import { C } from "../../../lib/theme.ts";
import { f } from "../../../lib/utils.ts";
import { SectionLabel, DataRow } from "../../primitives";
import type { GrowthAssumptionsProps } from "./GrowthAssumptions.types.ts";
import { PeriodBank } from "./PeriodBank.tsx";
import { blendGrowth } from "../../../lib/verdictCard/calcTUP.ts";

export function GrowthAssumptions({ inp, growthPeriod, growthYears, onGrowthPeriodChange }: GrowthAssumptionsProps) {
  const { money } = useMoney();
  const divYield = inp.dividendYield || 0;

  // The same steps the payback calculation takes (growth only, no dividend)
  const { usesPastGrowth, y1: fwd1, y2: fwd2, histBlended, fwdCompound, blended: blendedTerminal } = blendGrowth(inp);

  const y1Source = usesPastGrowth || inp.fwdGrowthSource === "past" ? "past growth"
    : inp.fwdGrowthSource === "revenue" ? "revenue est." : "analyst est.";
  const y2Source = !usesPastGrowth && inp.fwdGrowthY2 == null ? "same as Y1" : y1Source;

  const loss = inp.forwardEPS < 0
    ? `Analysts expect a loss of ${money(-inp.forwardEPS)} a share this fiscal year, so there is no earnings growth forecast.`
    : usesPastGrowth ? "Earnings are negative on average across last year and this year's forecast." : null;
  const standIn = usesPastGrowth ? "Past growth is used instead, but it can't turn a loss into a payback."
    : inp.fwdGrowthSource === "revenue" ? "Forecast revenue growth is used instead."
    : inp.fwdGrowthSource === "past" ? "Past growth is used instead." : "";

  const steps: [string, string, number][] = [
    ["Hist Blended", "(Hist + Y1) / 2", histBlended],
    ["Y1 Fwd Growth", y1Source, fwd1],
    ["Y2 Fwd Growth", y2Source, fwd2],
    ["Fwd Compound", "GM(Y1, Y2)", fwdCompound],
  ];

  return (
    <div>
      <SectionLabel num="02" title="Growth Assumptions" />
      <div className="row">
        <span className="label">Historical EPS Growth</span>
        <PeriodBank period={growthPeriod} years={growthYears} onChange={onGrowthPeriodChange} />
        <span className="value">{inp.historicalGrowth.toFixed(1)}%</span>
      </div>

      <table className="data-table" style={{ marginTop: 8 }}>
        <caption className="sr-only">How the growth rates are blended</caption>
        <thead><tr><th scope="col">Stage</th><th scope="col">Formula</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          {steps.map(([stage, formula, rate]) => (
            <tr key={stage}><td>{stage}</td><td style={{ color: C.text2 }}>{formula}</td><td className="num">{f(rate)}%</td></tr>
          ))}
          <tr data-hit="true"><td>Blended Rate</td><td style={{ color: C.text2 }}>(HB + FC) / 2</td><td className="num" style={{ color: C.accent }}>{f(blendedTerminal)}%</td></tr>
        </tbody>
      </table>
      {loss && <p className="fine" style={{ marginTop: 8 }}>{loss} {standIn}</p>}

      <DataRow
        label={<>Dividend Yield {divYield > 3 && <span className="badge" style={{ color: C.good }}>Accelerator</span>}</>}
        value={`${divYield.toFixed(1)}%`}
      />
      <DataRow
        total
        accent={C.accent}
        label={divYield > 0 ? "Final Blended Rate" : "Final Blended Rate (no dividend)"}
        value={divYield > 0
          ? `${f(blendedTerminal)}% + ${f(divYield)}% = ${f(blendedTerminal + divYield)}%`
          : `${f(blendedTerminal)}%`}
      />
    </div>
  );
}
