import { Lever, PixelIcon } from "../Machine";

interface LeverRailProps {
  loading: boolean;
  /** The lever has been pulled and is still looking for a stock. */
  pulling: boolean;
  onPull: () => void;
  onStop: () => void;
  oddsOpen: boolean;
  onToggleOdds: () => void;
  hasFilters: boolean;
}

/** The side of the machine: the arm, and under it the key for the odds or, during a pull, to stop. */
export function LeverRail({ loading, pulling, onPull, onStop, oddsOpen, onToggleOdds, hasFilters }: LeverRailProps) {
  return (
    <>
      <Lever onPull={onPull} pulling={pulling} disabled={loading} hasFilters={hasFilters} />
      {pulling
        ? <button type="button" className="key" data-tone="stop" onClick={onStop} aria-label="Stop the reels">Stop</button>
        : <button type="button" className="key" onClick={onToggleOdds} aria-expanded={oddsOpen} aria-label="Set the odds" title="Set the odds"><PixelIcon name="filter" size={18} /></button>}
    </>
  );
}
