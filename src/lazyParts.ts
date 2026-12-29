import { lazy } from "react";

/** The parts nobody sees on the first screen. The charts alone are half of the
 *  site's code, so the machine starts without them and fetches them right after. */
const results = () => import("./components/Results/ResultScreen.tsx");
const manual = () => import("./components/MethodologyPage");
const guide = () => import("./components/IntegrationGuide");
const watchlist = () => import("./components/Watchlist/WatchlistPage.tsx");

/** A page left open across a deploy asks for files that are gone. Loads the new
 *  version then, but not over and over if that doesn't help: PartBoundary takes over. */
const reloadIfGone = (error: unknown): Promise<never> => {
  const last = Number(sessionStorage.getItem("reloaded-at"));
  if (Date.now() - last > 60_000) {
    sessionStorage.setItem("reloaded-at", String(Date.now()));
    window.location.reload();
    return new Promise(() => {}); // still loading, until the page is replaced
  }
  throw error;
};

export const ResultScreen = lazy(() => results().then(m => ({ default: m.ResultScreen }), reloadIfGone));
export const MethodologyPage = lazy(() => manual().then(m => ({ default: m.MethodologyPage }), reloadIfGone));
export const IntegrationGuide = lazy(() => guide().then(m => ({ default: m.IntegrationGuide }), reloadIfGone));
export const WatchlistPage = lazy(() => watchlist().then(m => ({ default: m.WatchlistPage }), reloadIfGone));

/** Fetches them all, so they are there before anyone asks. */
export function fetchLazyParts() {
  for (const part of [results, manual, guide, watchlist]) part().catch(() => {}); // tried again when it is needed
}
