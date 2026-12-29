import { useEffect, useState } from "react";

/**
 * How a company comes up on the machine, one part after another:
 *
 * - `landing`: the reels stop one by one, then its name, verdict and gauge
 * - `payout`: the figures behind it, line by line (only where they have a glass of their own)
 * - `glass`: the big glass switches on and the buttons light up
 * - `done`: all there, nothing left to animate
 *
 * The styles read it from `data-reveal` on the machine.
 */
export type RevealStage = "landing" | "payout" | "glass" | "done";

const LAST_MS: Record<Exclude<RevealStage, "done">, number> = { landing: 1800, payout: 700, glass: 900 };

export function useReveal(landed: boolean, hasPayoutGlass: boolean): RevealStage {
  const [stage, setStage] = useState<RevealStage>("done");
  const [wasLanded, setWasLanded] = useState(landed);
  if (wasLanded !== landed) {
    setWasLanded(landed);
    setStage(landed && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "landing" : "done");
  }

  useEffect(() => {
    if (stage === "done") return;
    const next: RevealStage = stage === "landing" ? (hasPayoutGlass ? "payout" : "glass") : stage === "payout" ? "glass" : "done";
    const timer = setTimeout(() => setStage(next), LAST_MS[stage]);
    // Touching the machine brings up the rest at once
    const skip = (e: Event) => {
      // Playing the coin game to the last moment isn't asking for it to end
      if (e.target instanceof Element && e.target.closest(".coin-drop")) return;
      if (e instanceof KeyboardEvent && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
      setStage("done");
    };
    window.addEventListener("pointerdown", skip);
    window.addEventListener("keydown", skip);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
    };
  }, [stage, hasPayoutGlass]);

  return stage;
}
