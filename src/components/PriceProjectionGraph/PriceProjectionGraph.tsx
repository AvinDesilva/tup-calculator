import { useMoney } from "../../contexts/CurrencyContext.ts";
import { memo, useCallback, useMemo, useState } from "react";
import {
  ComposedChart, Line, XAxis, YAxis, CartesianGrid,
  ResponsiveContainer, Tooltip,
} from "recharts";
import { C } from "../../lib/theme.ts";
import type { PriceProjectionGraphProps } from "./PriceProjectionGraph.types.ts";
import { COLORS } from "./constants.ts";
import { useChartData } from "./useChartData.ts";
import { projectionNote, projectionRates } from "./projection.ts";
import { Traces } from "./Traces.tsx";
import { ChartTooltip } from "./ChartTooltip.tsx";
import { GraphLegend } from "./GraphLegend.tsx";
import { ViewWindowToggle } from "./ViewWindowToggle.tsx";

/** The point under the finger, lit like the one that draws the lines. */
function Spark({ cx, cy, color }: { cx?: number; cy?: number; color: string }) {
  if (cx == null || cy == null) return null;
  return (
    <g className="traces">
      <circle cx={cx} cy={cy} r={11} fill={color} opacity={0.18} />
      <circle cx={cx} cy={cy} r={7} fill={color} opacity={0.45} />
      <circle cx={cx} cy={cy} r={3} fill="#fffbea" />
    </g>
  );
}

function PriceProjectionGraphImpl({
  priceHistory,
  currentPrice,
  forwardEPS,
  scenarioValues,
  growthScenario,
  result,
  sma200,
  rollingDice,
  onScenarioChange,
  lifecycleStage,
  dividendYield,
}: PriceProjectionGraphProps) {
  const { symbol, money } = useMoney();
  const [viewYears, setViewYears] = useState<2 | 5 | 10>(2);
  const [showSma, setShowSma] = useState(true);

  const rates = useMemo(() => projectionRates(scenarioValues, result), [scenarioValues, result]);
  const missingNote = projectionNote(scenarioValues, rates, forwardEPS, money);
  const hasProjection = rates.bear != null || rates.base != null || rates.bull != null;

  const { chartData, chartKey, yDomain } = useChartData(
    priceHistory,
    currentPrice,
    rates,
    viewYears,
    rollingDice,
    lifecycleStage,
    dividendYield,
  );

  // A new company or another time window is drawn afresh; touching the graph finishes it
  const sweepKey = `${chartKey} ${viewYears}`;
  const [skipped, setSkipped] = useState<string | null>(null);
  const finish = () => setSkipped(sweepKey);

  const tickFmt = useCallback(
    (v: number) => `${symbol}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(v < 10 ? 2 : 0)}`,
    [symbol],
  );

  const tooltipContent = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (props: any) => <ChartTooltip {...props} currentPrice={currentPrice} tickFmt={tickFmt} />,
    [currentPrice, tickFmt],
  );

  if (currentPrice <= 0) {
    return (
      <p className="prose">No price data</p>
    );
  }

  return (
    <div className="graph" onPointerDown={finish}>
      <ViewWindowToggle viewYears={viewYears} setViewYears={setViewYears} />

      <div className="chart">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: -1, height: 1 }}>
          <ComposedChart
            key={chartKey}
            data={chartData}
            margin={{ top: 8, right: 14, bottom: 0, left: 0 }}
            title="Price projection chart"
            desc={hasProjection ? "Historical prices and bear, base, and bull scenario projections" : "Historical prices"}
          >
            <CartesianGrid stroke={C.borderWeak} vertical={false} />

            <XAxis
              dataKey="label"
              tick={{ fill: C.text2, fontSize: 16, fontFamily: C.mono }}
              tickLine={false}
              axisLine={{ stroke: C.text3, strokeWidth: 2 }}
              interval="preserveStart"
              minTickGap={28}
            />
            <YAxis
              tick={{ fill: C.text2, fontSize: 16, fontFamily: C.mono }}
              tickLine={false}
              axisLine={{ stroke: C.text3, strokeWidth: 2 }}
              tickFormatter={tickFmt}
              width={52}
              domain={yDomain}
            />

            <Tooltip
              content={tooltipContent}
              cursor={{ stroke: C.text2, strokeOpacity: 0.6, strokeWidth: 1.5 }}
            />

            <Traces data={chartData} chosen={growthScenario} showSma={showSma} sweepKey={sweepKey} skip={skipped === sweepKey} />

            {/* Unseen: they give the tooltip its figures and the spark under the finger */}
            {(["sma", "historical", "bear", "bull", "base"] as const).map(key => (
              <Line
                key={key}
                type="linear"
                dataKey={key}
                stroke="none"
                dot={false}
                activeDot={key === "sma" ? false : <Spark color={COLORS[key]} />}
                isAnimationActive={false}
                hide={key === "sma" && !showSma}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {chartData.length > 0 && (() => {
        const last = chartData[chartData.length - 1];
        const projYears = viewYears === 10 ? 10 : 5;
        return (
          <p className="sr-only">
            Current price {tickFmt(currentPrice)}.{" "}
            {hasProjection && <>{projYears}-year projections:{" "}</>}
            {last.bear != null && <>bear {tickFmt(last.bear)}, </>}
            {last.base != null && <>base {tickFmt(last.base)}, </>}
            {last.bull != null && <>bull {tickFmt(last.bull)}.</>}
          </p>
        );
      })()}

      {missingNote && (
        <p className="fine">
          {missingNote}
        </p>
      )}

      <GraphLegend
        showScenarios={hasProjection}
        growthScenario={growthScenario}
        onScenarioChange={onScenarioChange}
        showSma={showSma}
        setShowSma={setShowSma}
        sma200={sma200}
      />
    </div>
  );
}

export const PriceProjectionGraph = memo(PriceProjectionGraphImpl);
