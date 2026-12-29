import { useRef } from "react";
import type { CSSProperties } from "react";
import { C, scoreColor } from "../../lib/theme.ts";
import type { MetricContext } from "../../lib/guruRadar/metricHistory.ts";
import type { GuruRadarData } from "../../lib/guruRadar/types.ts";
import { Stepper } from "../Machine";
import { MetricCard } from "./MetricCard.tsx";
import { RadarChartPanel } from "./RadarChartPanel.tsx";

interface MetricsPanelProps {
  guruData: GuruRadarData;
  contexts: MetricContext[];
  /** How far the wheel has been turned. Runs past either end, so it can keep going round. */
  step: number;
  onStep: (step: number) => void;
  /** The closed machine has room for the wheel or the card, not both. */
  show: "both" | "wheel" | "card";
}

const SWIPE = 40; // px

/** Fourteen financial health metrics on a wheel. The one at the pin is explained. */
export function MetricsPanel({ guruData, contexts, step, onStep, show }: MetricsPanelProps) {
  const { radar, gurus, overallScore } = guruData;
  const count = radar.length;
  const index = ((step % count) + count) % count;
  const point = radar[index];
  const context = contexts.find(c => c.key === point.axis);
  const touchX = useRef<number | null>(null);

  const average = gurus.reduce((sum, g) => sum + g.score, 0) / gurus.length;

  // With 14 metrics, number 7 starts at the bottom, where the pin is
  const turn = (count / 2 - step) * (360 / count);

  const goTo = (next: number) => {
    // The short way round
    const delta = ((next - index + count + count / 2) % count) - count / 2;
    onStep(step + delta);
  };

  const wheel = (
    <div className="wheel" style={{ "--turn": `${turn}deg` } as CSSProperties} role="img" aria-label={`Financial health ${overallScore} out of 100: ${radar.map(p => `${p.axis} ${p.rawLabel}`).join(", ")}`}>
      <div className="wheel-turn"><RadarChartPanel radar={radar} color={scoreColor(average)} activeIndex={index} /></div>
      <div className="wheel-pin" />
    </div>
  );

  return (
    <div
      className="metrics"
      onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        if (touchX.current == null) return;
        const moved = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(moved) > SWIPE) onStep(step + (moved < 0 ? 1 : -1));
      }}
    >
      {show !== "card" && (
        <div className="row" style={{ borderBottom: 0, padding: 0, minHeight: 0 }}>
          <h3 className="label">Financial health</h3>
          <span className="value" style={{ color: scoreColor(average) }}>{overallScore}/100</span>
        </div>
      )}
      {show === "both" ? (
        <div className="metrics-duo">{wheel}<MetricCard point={point} context={context} /></div>
      ) : show === "wheel" ? wheel : <MetricCard point={point} context={context} alone />}
      <Stepper unit="metric" index={index} count={count} loops onChange={goTo}>
        {show === "wheel" ? <>{context?.title ?? point.axis}<br /><span style={{ color: C.accent }}>{point.rawLabel}</span></> : <>Metric {index + 1} of {count}</>}
      </Stepper>
    </div>
  );
}
