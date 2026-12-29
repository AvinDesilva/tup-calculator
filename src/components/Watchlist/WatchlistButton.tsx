import { PixelIcon } from "../Machine";

interface WatchlistButtonProps {
  ticker: string;
  isInWatchlist: boolean;
  isAuthenticated: boolean;
  onToggle: () => void;
}

export function WatchlistButton({ ticker, isInWatchlist, isAuthenticated, onToggle }: WatchlistButtonProps) {
  const label = isInWatchlist
    ? `Remove ${ticker} from watchlist`
    : isAuthenticated
      ? `Add ${ticker} to watchlist`
      : "Sign in to save to watchlist";
  return (
    <button type="button" className="key" onClick={onToggle} aria-label={label} title={label}>
      <PixelIcon name={isInWatchlist ? "star" : "starOutline"} size={18} color={isInWatchlist ? "var(--amber)" : undefined} />
    </button>
  );
}
