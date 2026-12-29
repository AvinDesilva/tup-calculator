import { C } from "./theme.ts";

/** What the drawings made of light share: the price graph and the metric wheel. */

/** Around a line, wide and faint to narrow and bright: strokes, because SVG blurs are slow on phones. */
export const HALO = [[12, 0.07], [8, 0.12], [5, 0.24]] as const;

/** Specks drifting behind: across and down in percent, and size. */
export const DUST = [
  [6, 12, 1.4], [17, 70, 1], [24, 34, 1.7], [31, 88, 1.2], [38, 52, 0.9], [45, 18, 1.2], [52, 78, 1.7], [58, 41, 1],
  [64, 9, 1.5], [70, 62, 1.2], [76, 28, 0.9], [82, 84, 1.6], [88, 47, 1.2], [94, 20, 1.6], [97, 72, 1],
];

/** The bright middle of a line in one of the score colours. */
export const coreOf = (color: string) => color === C.good ? "#c4ffe0" : color === C.bad ? "#ffd2c4" : "#fff0bf";
