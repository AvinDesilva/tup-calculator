/** A point on the glass, or a gap in the line. */
export type Spot = { x: number; y: number } | null;

const n = (v: number) => Math.round(v * 10) / 10;

/** The points as an SVG path. A gap lifts the pen. */
export function pathOf(spots: Spot[]): string {
  let d = "";
  let down = false;
  for (const s of spots) {
    if (s) d += `${down ? "L" : "M"}${n(s.x)} ${n(s.y)}`;
    down = s != null;
  }
  return d;
}

/** Where the line is at a given x, or null before it starts, in a gap and after it ends. */
export function spotAt(spots: Spot[], x: number): Spot {
  for (let i = 1; i < spots.length; i++) {
    const a = spots[i - 1], b = spots[i];
    if (a && b && x >= a.x && x <= b.x) {
      return { x, y: b.x === a.x ? b.y : a.y + (b.y - a.y) * ((x - a.x) / (b.x - a.x)) };
    }
  }
  return null;
}
