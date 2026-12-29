import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { DUST, HALO, coreOf } from "../../lib/glow.ts";
import type { RadarMetricPoint } from "../../lib/guruRadar/types.ts";
import { C } from "../../lib/theme.ts";
import { useSpring } from "../VerdictCard/useSpring.ts";
import { placeOf, reachAt, slice } from "./sonar.ts";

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

const WAIT_MS = 160; // while the static of the channel change clears
const TURN_MS = 1500;
const FADE_MS = 500;
const PING_MS = 550;
const BEHIND_MS = 70; // a point lights up just after the beam has gone over it, never before
const TRAIL = 14; // slices of afterglow behind the beam
const TRAIL_SLICE = 5; // degrees
const DONE = Infinity;

/** The metrics as a wheel that turns to bring one to the pin at the bottom.
 *  A sonar beam goes round once and leaves the outline glowing behind it.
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

  // ── The sweep. It draws straight to the page, not through React, at every frame ──
  const id = useId().replace(/\W/g, "");
  const seen = useRef<SVGPathElement>(null);
  const beam = useRef<SVGGElement>(null);
  const spark = useRef<SVGCircleElement>(null);
  const corners = useRef<(SVGGElement | null)[]>([]);
  const pings = useRef<(SVGCircleElement | null)[]>([]);
  const names = useRef<(SVGTextElement | null)[]>([]);
  /** Milliseconds since the beam set off. */
  const elapsed = useRef(0);

  const draw = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    const byPlace: number[] = [];
    radar.forEach((_, i) => { byPlace[placeOf(i, step, radar.length)] = reach(i); });
    draw.current = () => {
      const ms = elapsed.current;
      const turn = Math.max(0, ms / TURN_MS), over = ms >= TURN_MS + FADE_MS;
      const glow = over || ms < 0 ? 0 : Math.min(1, 1 - (ms - TURN_MS) / FADE_MS);
      seen.current?.setAttribute("d", slice(cx, cy, radius + 14, turn));
      beam.current?.setAttribute("opacity", String(glow));
      spark.current?.setAttribute("opacity", String(glow));
      if (!over) {
        beam.current?.setAttribute("transform", `rotate(${(turn * 360).toFixed(2)} ${cx} ${cy})`);
        const far = reachAt(byPlace, turn), angle = Math.PI / 2 + turn * 2 * Math.PI;
        spark.current?.setAttribute("cx", String(cx + Math.cos(angle) * far));
        spark.current?.setAttribute("cy", String(cy + Math.sin(angle) * far));
      }
      radar.forEach((_, i) => {
        const since = ms - BEHIND_MS - (placeOf(i, step, radar.length) / radar.length) * TURN_MS;
        const ping = since < 0 || since > PING_MS ? 1 : since / PING_MS;
        corners.current[i]?.setAttribute("opacity", since < 0 ? "0" : "1");
        pings.current[i]?.setAttribute("r", String(3 + ping * 15));
        pings.current[i]?.setAttribute("opacity", String((1 - ping) * 0.9));
        names.current[i]?.setAttribute("opacity", since < 0 ? "0" : String(Math.min(1, 0.25 + since / 200)));
      });
    };
    draw.current();
  });

  const ready = radius > 0;
  useEffect(() => {
    if (!ready) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      elapsed.current = DONE;
      draw.current();
      return;
    }
    let frame = 0;
    const start = performance.now() + WAIT_MS;
    const tick = (now: number) => {
      if (elapsed.current === DONE) return;
      elapsed.current = now - start;
      if (elapsed.current > TURN_MS + Math.max(FADE_MS, PING_MS)) elapsed.current = DONE;
      draw.current();
      frame = requestAnimationFrame(tick);
    };
    elapsed.current = -WAIT_MS;
    draw.current();
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ready, radar]);

  // Turning the wheel, or touching it, shows all of it at once
  const finish = () => { elapsed.current = DONE; draw.current(); };
  const firstStep = useRef(step);
  useEffect(() => {
    if (firstStep.current === step) return;
    firstStep.current = step;
    finish();
  }, [step]);

  return (
    <div ref={box} className="wheel" role="img" aria-label={label} onPointerDown={finish}>
      {radius > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            <clipPath id={`${id}seen`}><path ref={seen} /></clipPath>
            <radialGradient id={`${id}spark`}>
              <stop offset="0" stopColor="#fffbea" />
              <stop offset="0.12" stopColor="#fff3cf" />
              <stop offset="0.24" stopColor={color} stopOpacity="0.85" />
              <stop offset="0.6" stopColor={color} stopOpacity="0.42" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </radialGradient>
          </defs>

          <g className="dust">
            {DUST.map(([x, y, r]) => <circle key={x} cx={width * x / 100} cy={height * y / 100} r={r} />)}
          </g>
          {RINGS.map(ring => <circle key={ring} cx={cx} cy={cy} r={ring * radius} fill="none" stroke={ring === 1 ? C.text3 : C.border} strokeWidth={ring === 1 ? 1.5 : 1} />)}
          {spokes.map((_, i) => <line key={i} x1={cx} y1={cy} x2={at(i, radius).x} y2={at(i, radius).y} stroke={C.borderWeak} />)}

          <g ref={beam} opacity={0}>
            {Array.from({ length: TRAIL }, (_, n) => (
              <path key={n} d={slice(cx, cy, radius, TRAIL_SLICE / 360)} transform={`rotate(${-(n + 1) * TRAIL_SLICE} ${cx} ${cy})`} fill={color} fillOpacity={0.3 * (1 - n / TRAIL) ** 1.6} />
            ))}
            <line x1={cx} y1={cy} x2={cx} y2={cy + radius} stroke={color} strokeWidth={5} strokeOpacity={0.3} />
            <line x1={cx} y1={cy} x2={cx} y2={cy + radius} stroke={coreOf(color)} strokeWidth={1.5} />
          </g>

          <g clipPath={`url(#${id}seen)`} strokeLinejoin="round">
            <polygon points={outline(reach)} fill={color} fillOpacity={0.12} />
            {HALO.map(([w, opacity]) => <polygon key={w} points={outline(reach)} fill="none" stroke={color} strokeWidth={w} strokeOpacity={opacity} />)}
            <polygon points={outline(reach)} fill="none" stroke={coreOf(color)} strokeWidth={2.2} />
          </g>
          {radar.map((point, i) => {
            const on = i === activeIndex, tint = on ? C.accent : color;
            const { x, y } = at(i, reach(i));
            return (
              <g key={point.axis} ref={el => { corners.current[i] = el; }}>
                <circle cx={x} cy={y} r={on ? 12 : 6} fill={tint} opacity={on ? 0.25 : 0.3} />
                {on && <circle cx={x} cy={y} r={7.5} fill={tint} opacity={0.6} />}
                <circle cx={x} cy={y} r={on ? 4 : 2.4} fill="#fffbea" />
              </g>
            );
          })}
          {radar.map((point, i) => <circle key={point.axis} ref={el => { pings.current[i] = el; }} cx={at(i, reach(i)).x} cy={at(i, reach(i)).y} fill="none" stroke={coreOf(color)} strokeWidth={1.5} opacity={0} />)}
          <circle ref={spark} r={15} fill={`url(#${id}spark)`} opacity={0} />

          {radar.map((point, i) => {
            const on = i === activeIndex;
            if (!on && radius < SMALL) return null;
            // Beside the wheel a label starts at the rim; over and under it, it is centred
            const half = (point.axis.length * LETTER) / 2;
            const rim = at(i, radius + 13);
            const x = Math.max(half, Math.min(width - half, rim.x + spokes[i].x * half * 0.85));
            return <text key={point.axis} ref={el => { names.current[i] = el; }} className="wheel-label" x={x} y={rim.y} textAnchor="middle" dy="0.32em" fill={on ? C.accent : C.text2}>{point.axis}</text>;
          })}
          <path d={`M${cx} ${cy + radius + 26}l8 12h-16z`} fill={C.accent} />
        </svg>
      )}
    </div>
  );
}
