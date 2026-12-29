import { C } from "../../lib/theme.ts";

export type ChartPoint = {
  label: string;
  historical?: number;
  base?: number;
  bull?: number;
  bear?: number;
  sma?: number;
};

export const smaColor = "#cf8aff";

export const COLORS = {
  base: C.text1,
  bull: C.good,
  bear: C.bad,
  historical: C.accent,
  sma: smaColor,
} as const;

/** The bright middle of each glowing line. */
export const CORES = {
  base: "#ffffff",
  bull: "#c4ffe0",
  bear: "#ffd2c4",
  historical: "#fff0bf",
  sma: "#f0dcff",
} as const;
