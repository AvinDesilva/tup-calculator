import { useRef, useState } from "react";
import type { CSSProperties } from "react";

interface LeverProps {
  onPull: () => void;
  disabled?: boolean;
  /** Something is set that changes what the lever finds. */
  hasFilters?: boolean;
}

const TRAVEL = 64; // px a finger moves for a full pull
const CATCH = 0.55; // share of the travel at which the machine takes over
const RETURN_MS = 380;

/** The arm on the side of the machine. Click it, press Enter on it, or drag it down. */
export function Lever({ onPull, disabled = false, hasFilters = false }: LeverProps) {
  const [pull, setPull] = useState(0);
  const [held, setHeld] = useState(false);
  const startY = useRef<number | null>(null);
  const dragged = useRef(false);

  const fire = () => {
    setPull(1);
    setTimeout(() => setPull(0), RETURN_MS);
    onPull();
  };

  return (
    <button
      type="button"
      className="lever"
      disabled={disabled}
      aria-label={`Pull the lever for a random stock${hasFilters ? ", odds set" : ""}`}
      data-held={held || undefined}
      style={{ "--pull": pull, "--arm": Math.abs(1 - pull * 2), "--arm-top": Math.min(pull, 0.5) } as CSSProperties}
      onPointerDown={e => {
        if (e.button !== 0) return;
        startY.current = e.clientY;
        dragged.current = false;
        setHeld(true);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => {
        if (startY.current == null) return;
        const travelled = e.clientY - startY.current;
        if (Math.abs(travelled) > 6) dragged.current = true;
        setPull(Math.max(0, Math.min(1, travelled / TRAVEL)));
      }}
      onPointerUp={() => {
        const far = pull >= CATCH;
        startY.current = null;
        setHeld(false);
        if (!dragged.current) return; // a plain press: the click below fires it
        if (far) fire();
        else setPull(0);
      }}
      onPointerCancel={() => { startY.current = null; setHeld(false); setPull(0); }}
      onClick={() => {
        if (dragged.current) { dragged.current = false; return; }
        fire();
      }}
    >
      <span className="lever-slot"><span className="lever-arm" /><span className="lever-ball" /></span>
      {hasFilters && <span className="lamp lever-lamp" />}
    </button>
  );
}
