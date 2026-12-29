/** Where a metric sits on the wheel, counted clockwise from the pin, once the
 *  wheel has been turned by `step` (which can run past either end). */
export const placeOf = (metric: number, step: number, count: number) => (((metric - step) % count) + count) % count;

/** How far the outline reaches in the direction the beam points.
 *  `reaches` are its corners, evenly spaced around the circle from the start of
 *  the sweep; `turn` is how far round the beam is, from 0 to 1. */
export function reachAt(reaches: number[], turn: number): number {
  const count = reaches.length;
  const place = (turn - Math.floor(turn)) * count;
  const from = Math.floor(place) % count;
  const a = reaches[from], b = reaches[(from + 1) % count];
  const between = (2 * Math.PI) / count, past = (place - Math.floor(place)) * between;
  // Where the beam crosses the straight line from one corner to the next
  const across = a * Math.sin(past) + b * Math.sin(between - past);
  return across > 1e-9 ? (a * b * Math.sin(between)) / across : 0;
}

/** A slice of a circle, clockwise from straight down. */
export function slice(cx: number, cy: number, r: number, turn: number): string {
  if (turn <= 0) return `M${cx} ${cy}z`;
  if (turn >= 1) return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  const angle = Math.PI / 2 + turn * 2 * Math.PI;
  return `M${cx} ${cy}V${cy + r}A${r} ${r} 0 ${turn > 0.5 ? 1 : 0} 1 ${(cx + Math.cos(angle) * r).toFixed(2)} ${(cy + Math.sin(angle) * r).toFixed(2)}z`;
}
