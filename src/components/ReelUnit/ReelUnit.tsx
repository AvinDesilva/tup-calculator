import { Lever, PixelIcon, Reels } from "../Machine";
import type { ReelFace } from "../Machine";

interface ReelUnitProps {
  faces: [ReelFace, ReelFace, ReelFace];
  loading: boolean;
  /** The lever has been pulled and is still looking for a stock. */
  pulling: boolean;
  onPull: () => void;
  onStop: () => void;
  oddsOpen: boolean;
  onToggleOdds: () => void;
  hasFilters: boolean;
}

/** The reels with the lever beside them, and under it the key for the odds or, during a pull, to stop. */
export function ReelUnit({ faces, loading, pulling, onPull, onStop, oddsOpen, onToggleOdds, hasFilters }: ReelUnitProps) {
  return (
    <div className="reel-unit">
      <div className="reel-box"><Reels faces={faces} spinning={loading || pulling} /></div>
      <div className="reel-side">
        <Lever onPull={onPull} disabled={loading || pulling} hasFilters={hasFilters} />
        {pulling
          ? <button type="button" className="key" data-tone="stop" onClick={onStop} aria-label="Stop the reels">Stop</button>
          : <button type="button" className="key" onClick={onToggleOdds} aria-expanded={oddsOpen} aria-label="Set the odds" title="Set the odds"><PixelIcon name="filter" size={18} /></button>}
      </div>
    </div>
  );
}
