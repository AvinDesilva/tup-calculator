import type { ReactNode } from "react";
import type { RollFilters } from "../../lib/types.ts";

export interface HeroSearchProps {
  ticker: string;
  onTickerChange: (v: string) => void;
  onTickerSelect: (v: string) => void;
  onFetch: () => void;
  loading: boolean;
  error: string;
  retryAfter: number | null;
  onRollDice: () => void;
  onCancelDice: () => void;
  rollingDice: boolean;
  dicePhrase: string;
  /** Roll progress and suggestions, shown under the search row. */
  diceStatusSlot?: ReactNode;
  isFilterOpen: boolean;
  onToggleFilter: () => void;
  rollFilters: RollFilters;
  onApplyFilters: (f: RollFilters) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}
