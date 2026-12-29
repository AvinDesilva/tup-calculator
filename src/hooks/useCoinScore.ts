import { useEffect, useSyncExternalStore } from "react";
import { currentScore, signedIn, signedOut, subscribe } from "../lib/coinGame/score.ts";

export const useCoinScore = () => useSyncExternalStore(subscribe, currentScore);

/** Ties the score to whoever is signed in. */
export function useCoinAccount(userId: number | null) {
  useEffect(() => {
    if (userId == null) signedOut();
    else signedIn();
  }, [userId]);
}
