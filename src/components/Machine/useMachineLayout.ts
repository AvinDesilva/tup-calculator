import { useEffect, useState } from "react";

/**
 * How much of the machine is showing.
 *
 * - `single`: the closed machine, one cabinet. Phones, and iPhone Duo shut
 *   (382 × 580 upright, 594 × 368 on its side).
 * - `wide`: opened sideways, a second cabinet to the right. Desktop, and
 *   iPhone Duo open (951 × 585).
 * - `tall`: opened downwards, the second cabinet below. Tablets held upright,
 *   and iPhone Duo open and turned (669 × 867).
 */
export type MachineLayout = "single" | "wide" | "tall";

// Safari doesn't tell pages about the fold unless a feature flag is on, so
// opening the phone shows up only as the window getting bigger.
const WIDE = "(min-width: 760px) and (min-height: 480px) and (min-aspect-ratio: 21/20)";
const TALL = "(min-width: 600px) and (min-height: 700px) and (max-aspect-ratio: 21/20)";

// Not tall enough to show a cabinet's controls and signals together
const SHORT = "(max-height: 799px)";
// Not enough glass for a chart and its explanation side by side
const CRAMPED = "(max-width: 1099px) and (max-height: 999px)";

// A phone tall enough for the payout and its signals on one page
const LOFTY = "(min-height: 840px)";

const EXTEND_MS = 1100;

const matches = (query: string) => window.matchMedia(query).matches;

function read(): MachineLayout {
  if (matches(WIDE)) return "wide";
  if (matches(TALL)) return "tall";
  return "single";
}

export interface MachineState {
  layout: MachineLayout;
  /** The three below decide what shares a page and what gets its own. */
  short: boolean;
  cramped: boolean;
  lofty: boolean;
  /** Set for a moment after the machine opens or shuts, to run the animation. */
  motion: "extending" | "retracting" | null;
}

export function useMachineLayout(): MachineState {
  const [state, setState] = useState<MachineState>(() => ({ layout: read(), short: matches(SHORT), cramped: matches(CRAMPED), lofty: matches(LOFTY), motion: null }));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      const layout = read();
      const size = { short: matches(SHORT), cramped: matches(CRAMPED), lofty: matches(LOFTY) };
      setState(prev => {
        if (prev.layout === layout) return { ...prev, ...size };
        if (prev.layout !== "single" && layout !== "single") return { layout, ...size, motion: null }; // only turned
        return { layout, ...size, motion: layout === "single" ? "retracting" : "extending" };
      });
      clearTimeout(timer);
      timer = setTimeout(() => setState(prev => prev.motion ? { ...prev, motion: null } : prev), EXTEND_MS);
    };
    const queries = [WIDE, TALL, SHORT, CRAMPED, LOFTY].map(q => window.matchMedia(q));
    queries.forEach(q => q.addEventListener("change", update));
    return () => {
      clearTimeout(timer);
      queries.forEach(q => q.removeEventListener("change", update));
    };
  }, []);

  return state;
}
