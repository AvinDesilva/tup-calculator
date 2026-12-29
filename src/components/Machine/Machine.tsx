import type { ReactNode } from "react";
import type { MachineState } from "./useMachineLayout.ts";
import type { RevealStage } from "./useReveal.ts";

interface MachineProps extends Pick<MachineState, "layout" | "short" | "motion"> {
  marquee: ReactNode;
  /** The cabinet that is always there. */
  main: ReactNode;
  /** Slides out to its own cabinet when there is room, and otherwise sits in
   *  the first one. It stays the same element, so opening a folding phone keeps
   *  whatever was showing. */
  wing?: ReactNode;
  deck: ReactNode;
  /** How many message plates `main` has under the reels. The layout needs to
   *  know, and Safari does not always notice changes through CSS :has(). */
  plates?: number;
  /** True while the reels turn: runs the bulbs and rattles the cabinet. */
  busy?: boolean;
  /** Shrinks the reels on a closed machine that needs its height for the glass. */
  compact?: boolean;
  /** Which part of a new company is coming up. */
  reveal?: RevealStage;
  /** True for a moment after another deck button: static on the glass, like changing channel. */
  tuning?: boolean;
  /** The arm and its key, on the right side of the machine. With one, the main
   *  cabinet is on the right too, next to it. */
  lever?: ReactNode;
}

/** The cabinet every screen of the site lives in. It fills the window exactly;
 *  anything longer than its glass is paged or scrolls inside it. */
export function Machine({ layout, short, motion, marquee, main, wing, deck, plates = 0, busy = false, compact = false, reveal = "done", tuning = false, lever }: MachineProps) {
  return (
    <div className="wall">
      <div className="machine" data-layout={layout} data-short={short || undefined} data-motion={motion ?? undefined} data-busy={busy || undefined} data-compact={compact || undefined} data-reveal={reveal === "done" ? undefined : reveal} data-tuning={tuning || undefined} data-lever={lever ? true : undefined}>
        <header className="marquee plate">
          {marquee}
          <div className="bulbs" aria-hidden="true" />
        </header>
        <main id="main-content" className="bays" tabIndex={-1}>
          <div className="bay bay-main" data-alone={!wing || undefined} data-plates={plates || undefined}>{main}</div>
          {lever && <div className="bay rail">{lever}</div>}
          <div className="hinge" aria-hidden="true"><i /><i /><i /></div>
          {wing && <div className="bay bay-wing">{wing}</div>}
        </main>
        <div className="deck plate">{deck}</div>
      </div>
    </div>
  );
}
