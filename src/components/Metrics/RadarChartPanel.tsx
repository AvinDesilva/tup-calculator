import { memo } from "react";
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer } from "recharts";
import { C } from "../../lib/theme.ts";
import type { RadarMetricPoint } from "../../lib/guruRadar/types.ts";

interface Props {
  radar: RadarMetricPoint[];
  color: string;
  /** The metric at the pin. */
  activeIndex: number;
}

const LABEL_PUSH = 11; // px labels stand off from the outer ring

/** The chart on the wheel. Its container turns it, and the labels turn back
 *  the other way through the same --turn property, so they stay upright. */
function RadarChartPanelInner({ radar, color, activeIndex }: Props) {
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <RadarChart data={radar} outerRadius="98%" margin={{ top: 34, right: 56, bottom: 38, left: 56 }}>
        <PolarGrid stroke={C.border} />
        <PolarAngleAxis
          dataKey="axis"
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          tick={(props: any) => {
            const on = props.index === activeIndex;
            const dx = Number(props.x) - Number(props.cx);
            const dy = Number(props.y) - Number(props.cy);
            const reach = Math.hypot(dx, dy) || 1;
            const x = Number(props.x) + (dx / reach) * LABEL_PUSH;
            const y = Number(props.y) + (dy / reach) * LABEL_PUSH;
            return (
              <text
                className="wheel-label"
                data-on={on || undefined}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fill={on ? C.accent : C.text2}
                style={{ transformOrigin: `${x}px ${y}px` }}
              >
                {props.payload?.value}
              </text>
            );
          }}
        />
        <Radar
          dataKey="value"
          stroke={color}
          strokeWidth={3}
          fill={color}
          fillOpacity={0.22}
          isAnimationActive={false}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          dot={(props: any) => {
            const on = props.index === activeIndex;
            const size = on ? 12 : 6;
            return (
              <rect
                key={props.index}
                x={Number(props.cx) - size / 2}
                y={Number(props.cy) - size / 2}
                width={size}
                height={size}
                fill={on ? C.accent : color}
                stroke={C.bg}
                strokeWidth={on ? 2 : 0}
              />
            );
          }}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}

export const RadarChartPanel = memo(RadarChartPanelInner);
