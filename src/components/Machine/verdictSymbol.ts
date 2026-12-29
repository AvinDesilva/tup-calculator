import type { VerdictKey } from "../../lib/types.ts";
import type { IconName } from "./PixelIcon.tsx";

/** The symbol the third reel lands on. */
export const VERDICT_SYMBOL: Record<VerdictKey, IconName> = {
  strong_buy: "gem",
  buy: "cherry",
  spec_buy: "horseshoe",
  hold: "bell",
  stretched: "lemon",
  avoid: "skull",
};
