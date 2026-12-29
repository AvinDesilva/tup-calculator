import { useEffect, useState } from "react";

/**
 * How a company comes up on the machine, one part after another:
 *
 * - `landing`: the reels stop one by one, then its name, verdict and gauge
 * - `payout`: the figures behind it, line by line (only where they have a glass of their own)
 * - `glass`: the big glass switches on
 * - `done`: all there, nothing left to animate
 *
 * The styles read it from `data-reveal` on the machine.
 */
export type RevealStage = "landing" | "payout" | "glass" | "done";

const LAST_MS: Record<Exclude<RevealStage, "done">, number> = { landing: 1500, payout: 700, glass: 900 };
const GRACE_MS = 500; // a last tap in the coin game, just after it ends, isn't a tap to skip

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
    const since = performance.now();
    const skip = () => {
      if (stage === "landing" && performance.now() - since < GRACE_MS) return;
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
