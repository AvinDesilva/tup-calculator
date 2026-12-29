import { VERDICT } from "../../lib/constants.ts";
import type { TUPResult } from "../../lib/types.ts";
import type { ReelFace } from "../Machine/Reels.tsx";
import { VERDICT_SYMBOL } from "../Machine/verdictSymbol.ts";

type Faces = [ReelFace, ReelFace, ReelFace];

const IDLE: Faces = [{ value: "T" }, { value: "U" }, { value: "P" }];

/** What the reels stop on: the payback in two digits, then the verdict's symbol. */
export function reelFaces(result: Pick<TUPResult, "payback" | "paybackNote" | "verdict"> | null): Faces {
  if (!result) return IDLE;
  if (result.paybackNote) return [{ value: "N" }, { value: "/" }, { value: "A" }];
  if (result.payback == null) return [{ value: "3" }, { value: "0" }, { value: "+" }];
  const tens = Math.floor(result.payback / 10);
  return [
    { value: String(tens), dim: tens === 0 },
    { value: String(result.payback % 10) },
    { value: VERDICT_SYMBOL[result.verdict], color: VERDICT[result.verdict].color },
  ];
}
