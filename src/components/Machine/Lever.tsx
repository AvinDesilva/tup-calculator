import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

interface LeverProps {
  onPull: () => void;
  /** The reels are looking for a stock: the arm can't be pulled again until they stop. */
  pulling?: boolean;
  disabled?: boolean;
  /** Something is set that changes what the lever finds. */
  hasFilters?: boolean;
}

const CATCH_PX = 90; // how far a finger drags the arm before the machine takes over
const DOWN_MS = 640; // the swing down, with a beat at the bottom before it lets go
const SPRUNG_MS = 900;

/** The arm down the right side of the machine. Click it, press Enter on it, or
 *  drag it down. It swings down, knocks against the stop and slings back up
 *  while the reels turn. */
export function Lever({ onPull, pulling = false, disabled = false, hasFilters = false }: LeverProps) {
  const [drag, setDrag] = useState<number | null>(null);
  const [swing, setSwing] = useState<"up" | "down" | "sprung">("up");
  const grip = useRef({ y: 0, travel: 1, moved: false });

  // A pull can also start from a button elsewhere, and the arm goes with it
  const [wasPulling, setWasPulling] = useState(pulling);
  if (wasPulling !== pulling) {
    setWasPulling(pulling);
    if (pulling) setSwing("down");
  }

  useEffect(() => {
    if (swing === "up") return;
    const timer = setTimeout(() => setSwing(swing === "down" ? "sprung" : "up"), swing === "down" ? DOWN_MS : SPRUNG_MS);
    return () => clearTimeout(timer);
  }, [swing]);

  const fire = () => {
    setSwing("down");
    onPull();
  };

  return (
    <button
      type="button"
      className="lever"
      disabled={disabled || pulling}
      aria-label={`Pull the lever for a random stock${hasFilters ? ", odds set" : ""}`}
      data-arm={drag != null ? "held" : swing}
      style={{ "--pull": drag ?? (swing === "down" ? 1 : 0) } as CSSProperties}
      onPointerDown={e => {
        if (e.button !== 0) return;
        grip.current = { y: e.clientY, travel: Math.max(CATCH_PX, e.currentTarget.clientHeight - 80), moved: false };
        setDrag(0);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => {
        if (drag == null) return;
        const { y, travel, moved } = grip.current;
        const travelled = e.clientY - y;
        if (!moved && Math.abs(travelled) <= 6) return;
        grip.current.moved = true;
        setDrag(Math.max(0, Math.min(1, travelled / travel)));
      }}
      onPointerUp={() => {
        if (drag == null) return;
        setDrag(null);
        // A plain press is left to the click below
        if (grip.current.moved && drag * grip.current.travel >= CATCH_PX) fire();
      }}
      onPointerCancel={() => setDrag(null)}
      onClick={e => {
        // The click that ends a drag has been dealt with; one from the keyboard has no detail
        if (grip.current.moved && e.detail > 0) return;
        fire();
      }}
    >
      <span className="lever-slot">
        <span className="lever-streak" />
        <span className="lever-hub" />
        <span className="lever-arm" />
        <span className="lever-ball" />
      </span>
      {hasFilters && <span className="lamp lever-lamp" />}
    </button>
  );
}
