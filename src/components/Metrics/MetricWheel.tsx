import { useLayoutEffect, useRef, useState } from "react";
import type { RadarMetricPoint } from "../../lib/guruRadar/types.ts";
import { C } from "../../lib/theme.ts";
import { useSpring } from "../VerdictCard/useSpring.ts";

interface MetricWheelProps {
  radar: RadarMetricPoint[];
  color: string;
  /** How far the wheel has been turned, in metrics. */
  step: number;
  /** The metric at the pin. */
  activeIndex: number;
  label: string;
}

const RINGS = [0.25, 0.5, 0.75, 1];
const LETTER = 6.6; // px, the width of a letter at the labels' size
const ABOVE = 26; // px, for a label over the wheel
const BELOW = 46; // px, for a label under it and the pin
const BESIDE = 62; // px, for a label on either side
const SMALL = 74; // px, the radius under which only the label at the pin fits

/** The metrics as a wheel that turns to bring one to the pin at the bottom.
 *  Every position is worked out here and nothing is rotated by CSS: Safari
 *  loses track of text that is turned one way inside a drawing turned the other. */
export function MetricWheel({ radar, color, step, activeIndex, label }: MetricWheelProps) {
  const box = useRef<HTMLDivElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const turned = useSpring(step);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const radius = Math.max(0, Math.min((height - ABOVE - BELOW) / 2, width / 2 - BESIDE));
  const cx = width / 2;
  const cy = ABOVE + radius + (height - ABOVE - BELOW - radius * 2) / 2;
  // Straight down is the pin, and the metrics run clockwise from it
  const spokes = radar.map((_, i) => {
    const angle = Math.PI / 2 + ((i - turned) / radar.length) * 2 * Math.PI;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  });
  const at = (i: number, r: number) => ({ x: cx + spokes[i].x * r, y: cy + spokes[i].y * r });
  const outline = (r: (i: number) => number) => spokes.map((_, i) => { const p = at(i, r(i)); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(" ");
  const reach = (i: number) => (radar[i].value / 100) * radius;

  return (
    <div ref={box} className="wheel" role="img" aria-label={label}>
      {radius > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          {RINGS.map(ring => <polygon key={ring} points={outline(() => ring * radius)} fill="none" stroke={C.border} />)}
          {spokes.map((_, i) => <line key={i} x1={cx} y1={cy} x2={at(i, radius).x} y2={at(i, radius).y} stroke={C.border} />)}
          <polygon points={outline(reach)} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={3} />
          {radar.map((point, i) => {
            const on = i === activeIndex;
            const size = on ? 12 : 6;
            const { x, y } = at(i, reach(i));
            return <rect key={point.axis} x={x - size / 2} y={y - size / 2} width={size} height={size} fill={on ? C.accent : color} stroke={C.bg} strokeWidth={on ? 2 : 0} />;
          })}
          {radar.map((point, i) => {
            const on = i === activeIndex;
            if (!on && radius < SMALL) return null;
            // Beside the wheel a label starts at the rim; over and under it, it is centred
            const half = (point.axis.length * LETTER) / 2;
            const rim = at(i, radius + 13);
            const x = Math.max(half, Math.min(width - half, rim.x + spokes[i].x * half * 0.85));
            return <text key={point.axis} className="wheel-label" x={x} y={rim.y} textAnchor="middle" dy="0.32em" fill={on ? C.accent : C.text2}>{point.axis}</text>;
          })}
          <path d={`M${cx} ${cy + radius + 26}l8 12h-16z`} fill={C.accent} />
        </svg>
      )}
    </div>
  );
}
