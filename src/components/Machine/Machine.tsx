import type { ReactNode } from "react";
import type { MachineState } from "./useMachineLayout.ts";

interface MachineProps extends Pick<MachineState, "layout" | "motion"> {
  marquee: ReactNode;
  /** The cabinet that is always there. */
  main: ReactNode;
  /** Slides out to its own cabinet when there is room, and otherwise sits in
   *  the first one. It stays the same element, so opening a folding phone keeps
   *  whatever was showing. */
  wing?: ReactNode;
  deck: ReactNode;
  /** True while the reels turn: runs the bulbs and rattles the cabinet. */
  busy?: boolean;
  /** Shrinks the reels on a closed machine that needs its height for the glass. */
  compact?: boolean;
}

/** The cabinet every screen of the site lives in. It fills the window exactly;
 *  anything longer than its glass is paged or scrolls inside it. */
export function Machine({ layout, motion, marquee, main, wing, deck, busy = false, compact = false }: MachineProps) {
  return (
    <div className="wall">
      <div className="machine" data-layout={layout} data-motion={motion ?? undefined} data-busy={busy || undefined} data-compact={compact || undefined}>
        <header className="marquee plate">
          {marquee}
          <div className="bulbs" aria-hidden="true" />
        </header>
        <main id="main-content" className="bays" tabIndex={-1}>
          <div className="bay bay-main">{main}</div>
          <div className="hinge" aria-hidden="true"><i /><i /><i /></div>
          {wing && <div className="bay bay-wing">{wing}</div>}
        </main>
        <div className="deck plate">{deck}</div>
      </div>
    </div>
  );
}
