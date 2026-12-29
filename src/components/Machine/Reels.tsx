import { memo } from "react";
import type { CSSProperties } from "react";
import { PixelIcon } from "./PixelIcon.tsx";
import type { IconName } from "./PixelIcon.tsx";

export interface ReelFace {
  /** A digit, a letter from LETTERS, or the name of a symbol. */
  value: string;
  color?: string;
  /** For a leading zero. */
  dim?: boolean;
}

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const LETTERS = ["T", "U", "P", "N", "/", "A", "+", "-"];
const SYMBOLS: IconName[] = ["gem", "cherry", "horseshoe", "bell", "lemon", "skull", "question"];
// Digits twice, so a reel always has something to roll past on its way to one
const CELLS = [...DIGITS, ...DIGITS, ...LETTERS, ...SYMBOLS, "0"];

const cellOf = (value: string) => {
  const digit = DIGITS.indexOf(value);
  return digit >= 0 ? digit + DIGITS.length : CELLS.indexOf(value);
};

interface ReelsProps {
  faces: [ReelFace, ReelFace, ReelFace];
  spinning: boolean;
}

/** Three reels. Decorative: the text next to them says what they show. */
function ReelsImpl({ faces, spinning }: ReelsProps) {
  return (
    <div className="reels" aria-hidden="true" data-spinning={spinning || undefined}>
      {faces.map((face, i) => (
        <div key={i} className="reel">
          <div
            key={spinning ? "spinning" : "stopped"}
            className="reel-strip"
            style={{ "--cell": cellOf(face.value), "--cells": CELLS.length, "--stop": `${i * 140}ms` } as CSSProperties}
          >
            {CELLS.map((cell, c) => {
              const landed = !spinning && c === cellOf(face.value);
              return (
                <span key={c} className="reel-cell" data-landed={landed || undefined} data-dim={(landed && face.dim) || undefined} style={landed ? { color: face.color } : undefined}>
                  {cell.length > 1 ? <PixelIcon name={cell as IconName} size={12} className="reel-symbol" /> : cell}
                </span>
              );
            })}
          </div>
        </div>
      ))}
      <div className="payline" />
    </div>
  );
}

export const Reels = memo(ReelsImpl);
