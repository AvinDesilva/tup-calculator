import type { ReactNode } from "react";
import { PixelIcon } from "./PixelIcon.tsx";

interface StepperProps {
  /** What one step moves by, e.g. "metric" or "page". */
  unit: string;
  index: number;
  count: number;
  onChange: (index: number) => void;
  /** Goes round from the last to the first. */
  loops?: boolean;
  children: ReactNode;
}

/** Two arrow buttons with a readout between them. */
export function Stepper({ unit, index, count, onChange, loops = false, children }: StepperProps) {
  return (
    <div className="stepper">
      <button type="button" className="key" aria-label={`Previous ${unit}`} disabled={!loops && index === 0} onClick={() => onChange((index - 1 + count) % count)}>
        <PixelIcon name="left" />
      </button>
      <div className="stepper-readout" aria-live="polite">{children}</div>
      <button type="button" className="key" aria-label={`Next ${unit}`} disabled={!loops && index === count - 1} onClick={() => onChange((index + 1) % count)}>
        <PixelIcon name="right" />
      </button>
    </div>
  );
}
