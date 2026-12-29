import type { RollFilters } from "../../lib/types.ts";

export interface DiceFilterBarProps {
  activeFilters: RollFilters;
  onApply: (f: RollFilters) => void;
  onReset: () => void;
  onClose: () => void;
}
