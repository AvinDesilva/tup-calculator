import { useId, useState } from "react";
import { C } from "../../lib/theme.ts";
import { ArrowBadge } from "../primitives";
import { SlotDigit } from "../VerdictCard/SlotDigit.tsx";

interface GuruScoreRowProps {
  name: string;
  score: number;
  reasoning: string;
  isOpen: boolean;
  onToggle: () => void;
  /** False until the section scrolls into view, so the bar can grow in */
  barVisible: boolean;
  barDelayMs: number;
}

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** One guru's score. Tapping it opens the reasoning underneath and rolls the
 *  score the way the Verdict number rolls.
 *
 *  Opens on click only, never on hover: touch browsers fire hover events while
 *  the rows move under the finger, which made rows open each other (issue 3). */
export function GuruScoreRow({ name, score, reasoning, isOpen, onToggle, barVisible, barDelayMs }: GuruScoreRowProps) {
  const panelId = useId();
  const [spinKey, setSpinKey] = useState(0);
  const color = score >= 8 ? "#10d97e" : score >= 4 ? "#f5a020" : "#e03030";

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => {
          if (!isOpen) setSpinKey(k => k + 1);
          onToggle();
        }}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          width: "100%",
          minHeight: 36,
          padding: 0,
          background: "none",
          border: "none",
          cursor: "pointer",
          touchAction: "manipulation",
          WebkitTapHighlightColor: "transparent",
        }}
      >
        <span style={{ width: 72, fontSize: 10, color: isOpen ? C.text1 : C.text2, fontFamily: C.mono, flexShrink: 0, textAlign: "right", transition: "color 0.3s ease" }}>
          {name}
        </span>
        <span aria-hidden="true" style={{ flex: "1 1 0", height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden" }}>
          <span style={{
            display: "block",
            width: barVisible ? `${(score / 10) * 100}%` : "0%",
            height: "100%",
            background: color,
            borderRadius: 3,
            transition: "width 0.4s ease",
            transitionDelay: `${barDelayMs}ms`,
          }} />
        </span>
        <span style={{ position: "relative", width: 36, fontSize: 12, fontWeight: 700, color, fontFamily: C.mono, flexShrink: 0, textAlign: "left" }}>
          <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", lineHeight: 1 }}>
            {String(score).split("").map((d, i) => (
              <SlotDigit key={i} digit={Number(d)} color={color} delay={120 + i * 60} spinKey={spinKey} fadeEdges={false} />
            ))}
            /10
          </span>
          <span className="sr-only">{score} out of 10</span>
        </span>
        <ArrowBadge direction={isOpen ? "up" : "down"} color={isOpen ? color : C.accent} />
      </button>

      {/* Animating the grid row from 0fr to 1fr opens to the text's own height */}
      <div
        id={panelId}
        style={{
          display: "grid",
          gridTemplateRows: isOpen ? "1fr" : "0fr",
          // Hidden, not just collapsed, so screen readers skip closed panels
          visibility: isOpen ? "visible" : "hidden",
          transition: `grid-template-rows 0.45s ${EASE}, visibility 0.45s`,
        }}
      >
        <div style={{ overflow: "hidden", minHeight: 0 }}>
          <div style={{
            margin: "2px 30px 8px 80px",
            padding: "7px 10px",
            border: `1px solid ${color}33`,
            background: `${color}0d`,
            fontSize: 11,
            color: C.text2,
            lineHeight: 1.5,
            opacity: isOpen ? 1 : 0,
            transform: isOpen ? "translateY(0)" : "translateY(-10px)",
            transition: `opacity 0.35s ease, transform 0.45s ${EASE}`,
          }}>
            {reasoning}
          </div>
        </div>
      </div>
    </div>
  );
}
