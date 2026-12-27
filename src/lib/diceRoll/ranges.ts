import type { TupRangeFilter } from "../types.ts";

/** TUP ranges in ascending order, so neighbours in the array are neighbours in years. */
export const TUP_RANGE_ORDER: TupRangeFilter[] = ["≤7", "8–9", "10–12", "13–15", "15+"];

function inRange(pb: number, range: TupRangeFilter): boolean {
  switch (range) {
    case "≤7":    return pb <= 7;
    case "8–9":   return pb >= 8 && pb <= 9;
    case "10–12": return pb >= 10 && pb <= 12;
    case "13–15": return pb >= 13 && pb <= 15;
    case "15+":   return pb > 15;
  }
}

/**
 * Does a payback satisfy the selected ranges? With nothing selected the dice
 * still skip extreme paybacks, which usually mean broken or one-off data.
 */
export function matchesTupRange(pb: number | null | undefined, ranges: TupRangeFilter[]): boolean {
  if (pb == null || !Number.isFinite(pb) || pb <= 0) return false;
  if (ranges.length === 0) return pb > 4 && pb < 18;
  return ranges.some(r => inRange(pb, r));
}
