import { PixelIcon } from "./PixelIcon.tsx";
import type { IconName } from "./PixelIcon.tsx";

export interface DeckButton {
  id: string;
  label: string;
  icon: IconName;
  onPress: () => void;
  /** Lit while what it opens is showing. */
  pressed?: boolean;
  disabled?: boolean;
  tone?: "hot";
}

/** The row of big buttons along the bottom of the machine. */
export function Deck({ label, buttons }: { label: string; buttons: DeckButton[] }) {
  return (
    <nav className="deck-row" aria-label={label}>
      {buttons.map(b => (
        <button key={b.id} type="button" className="arcade" data-tone={b.tone} aria-pressed={b.pressed} disabled={b.disabled} onClick={b.onPress}>
          <PixelIcon name={b.icon} size={18} />
          <span>{b.label}</span>
        </button>
      ))}
    </nav>
  );
}
