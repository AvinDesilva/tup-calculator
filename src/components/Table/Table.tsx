import { useMoney } from "../../contexts/CurrencyContext.ts";
import { useState } from "react";
import { VERDICT } from "../../lib/constants.ts";
import { C } from "../../lib/theme.ts";
import { Stepper, useRowsThatFit } from "../Machine";
import { NumberEdit } from "../primitives";
import type { TableProps } from "./Table.types.ts";

const ROW = 34;
const HEADINGS = 30;

/** Year by year, a glassful at a time. */
export function Table({ result, growthOverrides, onGrowthChange }: TableProps) {
  const { money } = useMoney();
  const [editingYear, setEditingYear] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [ref, perPage] = useRowsThatFit(ROW, HEADINGS);

  if (!result?.rows) return null;
  const hitColor = VERDICT[result.verdict].color;
  const shown = result.rows.filter((_, i) => i < Math.max(15, (result.payback || 15) + 2));
  const pages = Math.ceil(shown.length / perPage);
  const current = Math.min(page, pages - 1);
  const rows = shown.slice(current * perPage, (current + 1) * perPage);

  return (
    <>
      <div ref={ref} style={{ flex: "1 1 0", minHeight: 0, overflow: "hidden auto" }}>
        <table className="data-table">
          <caption className="sr-only">Year-by-year EPS payback breakdown</caption>
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col">Growth</th>
              <th scope="col">EPS</th>
              <th scope="col">Total EPS</th>
              <th scope="col">Left</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => {
              const hit = r.year === result.payback;
              const past = result.payback != null && r.year > result.payback;
              const pre = r.year < result.startYr;
              return (
                <tr key={r.year} data-hit={hit || undefined} data-past={past || pre || undefined}>
                  <td className="num" style={hit ? { color: hitColor } : undefined}>
                    {r.year}{hit && <span className="sr-only"> payback year</span>}{pre && <span className="sr-only"> before profit</span>}
                  </td>
                  <td className="num" style={{ color: growthOverrides[r.year] !== undefined ? C.accent : undefined }}>
                    {editingYear === r.year ? (
                      <NumberEdit
                        label={`Edit growth rate for year ${r.year}`}
                        initial={r.growthRate.toFixed(1)}
                        onSave={v => onGrowthChange(r.year, Math.max(-100, Math.min(v, 200)))}
                        onClose={() => setEditingYear(null)}
                      />
                    ) : (
                      <button type="button" className="editable" onClick={() => setEditingYear(r.year)} aria-label={`Edit growth rate for year ${r.year}, currently ${r.growthRate.toFixed(1)}%`}>
                        {r.growthRate.toFixed(1)}%
                      </button>
                    )}
                  </td>
                  <td className="num">{money(r.annual)}</td>
                  <td className="num" style={{ color: hit ? hitColor : past ? undefined : C.accentAlt }}>{money(r.cum)}</td>
                  <td className="num">{hit ? <span style={{ color: hitColor }}>Paid</span> : r.remaining > 0 ? money(r.remaining) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <Stepper unit="years" index={current} count={pages} onChange={setPage}>
          Years {rows[0].year}-{rows[rows.length - 1].year} of {shown.length}
        </Stepper>
      )}
    </>
  );
}
