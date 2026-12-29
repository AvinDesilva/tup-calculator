import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { C } from "../../../lib/theme.ts";
import type { EpsGrowthPoint } from "../../../lib/types.ts";
import { PeriodBank } from "./PeriodBank.tsx";

interface EpsTrendProps {
  /** Newest first. */
  history: EpsGrowthPoint[];
  period: "5yr" | "10yr";
  years: { short: number; long: number };
  onPeriodChange: (period: "5yr" | "10yr") => void;
}

/** EPS growth in each past year. */
export function EpsTrend({ history, period, years, onPeriodChange }: EpsTrendProps) {
  const shown = history.slice(0, period === "5yr" ? years.short : years.long).reverse().map(d => ({ year: d.year, pct: d.growth * 100 }));

  // One wild year would flatten the rest, so uneven histories use a square-root
  // scale. The labels always give the real figure.
  const sizes = shown.map(d => Math.abs(d.pct)).filter(v => v > 0);
  const uneven = sizes.length > 0 && Math.max(...sizes) / Math.max(Math.min(...sizes), 1) > 5;
  const data = shown.map(d => ({ ...d, bar: uneven ? Math.sign(d.pct) * Math.sqrt(Math.abs(d.pct)) : d.pct }));

  return (
    <div className="graph">
      <div className="row" style={{ borderBottom: 0, padding: 0 }}>
        <h3 className="label">EPS growth by year</h3>
        <PeriodBank period={period} years={years} onChange={onPeriodChange} />
      </div>
      <div className="chart" role="img" aria-label={`EPS growth history: ${shown.map(d => `${d.year} ${d.pct.toFixed(0)}%`).join(", ")}`} style={{ minHeight: 130 }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={data} margin={{ top: 22, right: 4, bottom: 0, left: 4 }} barCategoryGap="22%">
            <XAxis dataKey="year" tick={{ fill: C.text2, fontSize: 17, fontFamily: C.mono }} tickFormatter={(y: string) => y.length === 4 ? `'${y.slice(2)}` : y} axisLine={false} tickLine={false} interval={0} />
            <YAxis hide domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]} padding={{ bottom: data.some(d => d.bar < 0) ? 22 : 0 }} />
            <ReferenceLine y={0} stroke={C.border} strokeWidth={2} />
            <Bar dataKey="bar" isAnimationActive={false}>
              {data.map(d => <Cell key={d.year} fill={d.pct >= 0 ? C.good : C.bad} />)}
              <LabelList dataKey="pct" position="top" formatter={(v: unknown) => `${Number(v).toFixed(0)}%`} style={{ fill: C.text1, fontSize: 17, fontFamily: C.mono }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {uneven && <p className="fine">Bars are squeezed so the extreme years don&apos;t hide the rest. The labels are exact.</p>}
    </div>
  );
}
