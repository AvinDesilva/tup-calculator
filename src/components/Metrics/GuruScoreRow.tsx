import { useId, useState } from "react";
import { C, scoreColor } from "../../lib/theme.ts";
import { PixelIcon } from "../Machine";
import { SlotDigit } from "../VerdictCard/SlotDigit.tsx";

interface GuruScoreRowProps {
  name: string;
  score: number;
  reasoning: string;
  isOpen: boolean;
  onToggle: () => void;
  /** False for the first frame, so the bar can fill up */
  filled: boolean;
  delayMs: number;
}

/** One guru's score. Tapping it opens the reasoning underneath and rolls the
 *  score the way the reels roll.
 *
 *  Opens on click only, never on hover: touch browsers fire hover events while
 *  the rows move under the finger, which made rows open each other (issue 3). */
export function GuruScoreRow({ name, score, reasoning, isOpen, onToggle, filled, delayMs }: GuruScoreRowProps) {
  const panelId = useId();
  const [spinKey, setSpinKey] = useState(0);
  const color = scoreColor(score);

  return (
    <div>
      <button
        type="button"
        className="guru"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => {
          if (!isOpen) setSpinKey(k => k + 1);
          onToggle();
        }}
      >
        <span className="guru-name" style={{ color: isOpen ? C.text1 : C.text2 }}>{name}</span>
        <span className="gauge" aria-hidden="true">
          <span style={{ width: filled ? `${score * 10}%` : "0%", background: color, transitionDelay: `${delayMs}ms` }} />
        </span>
        <span className="guru-score" style={{ color }}>
          <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center" }}>
            {String(score).split("").map((d, i) => (
              <SlotDigit key={i} digit={Number(d)} color={color} delay={120 + i * 60} spinKey={spinKey} />
            ))}
            /10
          </span>
          <span className="sr-only">{score} out of 10</span>
        </span>
        <PixelIcon name={isOpen ? "up" : "down"} size={16} color={isOpen ? color : C.accent} />
      </button>

      {/* Animating the grid row from 0fr to 1fr opens to the text's own height.
          Hidden, not just collapsed, so screen readers skip closed panels. */}
      <div id={panelId} className="guru-panel" data-open={isOpen || undefined}>
        <div><div className="notice" style={{ color }}><p>{reasoning}</p></div></div>
      </div>
    </div>
  );
}
