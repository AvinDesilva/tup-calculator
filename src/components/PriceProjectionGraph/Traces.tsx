import { useEffect, useId, useLayoutEffect, useMemo, useRef } from "react";
import { usePlotArea, useYAxisScale } from "recharts";
import { C } from "../../lib/theme.ts";
import type { GrowthScenario } from "../../lib/types.ts";
import { COLORS, CORES } from "./constants.ts";
import type { ChartPoint } from "./constants.ts";
import { pathOf, spotAt } from "./trace.ts";
import type { Spot } from "./trace.ts";

type LineKey = "sma" | "historical" | GrowthScenario;

/** The spark crosses the past at a steady speed, then shoots through the forecasts. */
const PAST_MS = 1200;
const FORECAST_MS = 450;
const FADE_MS = 350;
/** Wide and faint to narrow and bright: strokes, because SVG blurs are slow on phones. */
const HALO = [[12, 0.07], [8, 0.12], [5, 0.24]] as const;
const DUST = [
  [6, 12, 1.4], [17, 70, 1], [24, 34, 1.7], [31, 88, 1.2], [38, 52, 0.9], [45, 18, 1.2], [52, 78, 1.7], [58, 41, 1],
  [64, 9, 1.5], [70, 62, 1.2], [76, 28, 0.9], [82, 84, 1.6], [88, 47, 1.2], [94, 20, 1.6], [97, 72, 1],
];

interface TracesProps {
  data: ChartPoint[];
  chosen: GrowthScenario;
  showSma: boolean;
  /** The lines are drawn afresh whenever this changes. */
  sweepKey: string;
  /** Show the finished drawing at once. */
  skip: boolean;
}

/**
 * The lines on the price graph, drawn in light: a spark runs across with an upright line through it and leaves the glowing price behind. At
 * today it splits, one spark for each forecast.
 */
export function Traces({ data, chosen, showSma, sweepKey, skip }: TracesProps) {
  const id = useId().replace(/\W/g, "");
  const plot = usePlotArea();
  const scale = useYAxisScale();
  const clip = useRef<SVGRectElement>(null);
  const beam = useRef<SVGLineElement>(null);
  const sparks = useRef<Partial<Record<LineKey, SVGGElement | null>>>({});
  /** How far the drawing has come: 0 to 1, then up to 2 while the sparks go out. */
  const progress = useRef(0);

  const lines = useMemo(() => {
    if (!plot || !scale) return null;
    const step = plot.width / Math.max(1, data.length - 1);
    const spots = (key: LineKey): Spot[] => data.map((p, i) => {
      const y = p[key] == null ? undefined : scale(p[key]);
      return typeof y === "number" ? { x: plot.x + i * step, y } : null;
    });
    return { sma: spots("sma"), historical: spots("historical"), bear: spots("bear"), base: spots("base"), bull: spots("bull") };
  }, [data, plot, scale]);

  const draw = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    draw.current = () => {
      if (!plot || !lines) return;
      const at = Math.min(1, progress.current);
      const glow = progress.current >= 2 ? 0 : Math.min(1, 2 - progress.current);
      const x = plot.x + plot.width * at;
      clip.current?.setAttribute("width", String(Math.max(0, x - plot.x + 10 + (at === 1 ? 20 : 0))));
      beam.current?.setAttribute("transform", `translate(${x} 0)`);
      beam.current?.setAttribute("opacity", String(glow));
      for (const key of ["historical", "bear", "base", "bull"] as const) {
        const spot = glow > 0 ? spotAt(lines[key], Math.min(x, plot.x + plot.width - 0.01)) : null;
        const spark = sparks.current[key];
        spark?.setAttribute("opacity", spot ? String(glow) : "0");
        if (spot) spark?.setAttribute("transform", `translate(${spot.x} ${spot.y})`);
      }
    };
    draw.current();
  });

  const ready = lines != null;
  /** Where today is across the graph, 0 to 1. */
  const split = data.filter(p => p.historical != null).length > 1
    ? data.reduce((last, p, i) => p.historical != null ? i : last, 0) / (data.length - 1)
    : 0;
  useEffect(() => {
    if (!ready) return;
    if (skip || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      progress.current = 2;
      draw.current();
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const ms = Math.max(0, now - start);
      const end = PAST_MS + (split < 1 ? FORECAST_MS : 0);
      progress.current = ms < PAST_MS ? split * ms / PAST_MS
        : ms < end ? split + (1 - split) * (ms - PAST_MS) / FORECAST_MS
        : Math.min(2, 1 + (ms - end) / FADE_MS);
      draw.current();
      if (progress.current < 2) frame = requestAnimationFrame(tick);
    };
    progress.current = 0;
    draw.current();
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ready, sweepKey, skip, split]);

  if (!plot || !lines) return null;

  const drawn = lines.historical.filter(s => s != null);
  const today = drawn[drawn.length - 1];
  const others = (["bear", "bull", "base"] as const).filter(k => k !== chosen);
  const order: LineKey[] = [...(showSma ? ["sma" as const] : []), ...others, chosen, "historical"];
  const bright = (key: LineKey) => key === "historical" || key === chosen;

  return (
    <g className="traces" aria-hidden="true">
      <defs>
        <clipPath id={`${id}drawn`}><rect ref={clip} x={plot.x - 10} y={plot.y - 20} width={0} height={plot.height + 40} /></clipPath>
        {(["historical", "bear", "base", "bull"] as const).map(key => (
          <radialGradient key={key} id={`${id}${key}`}>
            <stop offset="0" stopColor="#fffbea" />
            <stop offset="0.12" stopColor="#fff3cf" />
            <stop offset="0.24" stopColor={COLORS[key]} stopOpacity="0.85" />
            <stop offset="0.6" stopColor={COLORS[key]} stopOpacity="0.42" />
            <stop offset="1" stopColor={COLORS[key]} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>

      <g key={sweepKey} className="dust">
        {DUST.map(([x, y, r]) => <circle key={x} cx={plot.x + plot.width * x / 100} cy={plot.y + plot.height * y / 100} r={r} />)}
      </g>
      {today && <line x1={today.x} x2={today.x} y1={plot.y} y2={plot.y + plot.height} stroke={C.text3} strokeDasharray="3 6" strokeWidth={1.5} />}
      <line ref={beam} x1={0} x2={0} y1={plot.y} y2={plot.y + plot.height} stroke={C.text2} strokeOpacity={0.6} strokeWidth={1.5} />

      <g clipPath={`url(#${id}drawn)`} fill="none" strokeLinejoin="round" strokeLinecap="round">
        {order.map(key => {
          const d = pathOf(lines[key]);
          return d && (
            <g key={key} opacity={bright(key) ? 1 : 0.6}>
              {(bright(key) ? HALO : HALO.slice(1, 2)).map(([width, opacity]) => <path key={width} d={d} stroke={COLORS[key]} strokeWidth={width} strokeOpacity={opacity} />)}
              <path d={d} stroke={bright(key) ? CORES[key] : COLORS[key]} strokeWidth={bright(key) ? 2.2 : 1.6} />
            </g>
          );
        })}
      </g>

      {[...others, chosen, "historical" as const].map(key => (
        <g key={key} ref={el => { sparks.current[key] = el; }} opacity={0}>
          <circle r={key === "historical" || key === chosen ? 17 : 10} fill={`url(#${id}${key})`} />
        </g>
      ))}
    </g>
  );
}
