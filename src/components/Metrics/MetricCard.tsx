import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, ReferenceLine } from "recharts";
import { C, scoreColor } from "../../lib/theme.ts";
import type { MetricContext } from "../../lib/guruRadar/metricHistory.ts";
import type { RadarMetricPoint } from "../../lib/guruRadar/types.ts";

interface Props {
  point: RadarMetricPoint;
  /** Missing when there is nothing to explain it with. */
  context: MetricContext | undefined;
  /** Has the glass to itself. */
  alone?: boolean;
}

/** One metric: its value and score, what it means, and how it has moved. */
export function MetricCard({ point, context, alone }: Props) {
  const color = scoreColor(point.value / 10);
  return (
    <div className="metric" data-alone={alone || undefined}>
      <div className="metric-head">
        <div>
          <h3 className="label" style={{ color: C.accent, fontSize: 13 }}>{context?.title ?? point.axis}</h3>
          {context && <div className="fine" style={{ color: C.text3 }}>{context.formula}</div>}
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div className="num" style={{ fontSize: 28, lineHeight: 1, color }}>{point.rawLabel}</div>
          <div className="fine">{Math.round(point.value)}/100</div>
        </div>
      </div>
      {context && <p className="fine">{context.description}</p>}
      {context?.hasHistory && context.history.length > 0 ? (
        <div className="metric-bars chart" role="img" aria-label={`Year over year: ${context.history.map(h => `${h.year} ${h.value == null ? "no figure" : Number(h.value.toFixed(2))}`).join(", ")}`}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={context.history} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barCategoryGap="25%">
              <XAxis dataKey="year" tick={{ fill: C.text2, fontSize: 16, fontFamily: C.mono }} axisLine={false} tickLine={false} height={20} />
              <YAxis hide />
              <ReferenceLine y={0} stroke={C.border} strokeWidth={2} />
              <Bar dataKey="value" isAnimationActive={false}>
                {context.history.map((h, i) => <Cell key={i} fill={(h.value ?? 0) >= 0 ? C.good : C.bad} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : <p className="fine" style={{ color: C.text3 }}>Historical trend not available</p>}
    </div>
  );
}
