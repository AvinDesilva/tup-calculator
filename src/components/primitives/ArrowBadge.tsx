import { C } from "../../lib/theme.ts";

const ROTATION = { left: 90, down: 0, right: -90, up: 180 } as const;

interface ArrowBadgeProps {
  direction: keyof typeof ROTATION;
  color?: string;
  size?: number;
}

/** Round, outlined arrow marking a control that opens or moves something.
 *  Decorative: the button around it carries the accessible name and state. */
export function ArrowBadge({ direction, color = C.accent, size = 22 }: ArrowBadgeProps) {
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        boxSizing: "border-box",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "50%",
        border: `1px solid ${color}88`,
        background: `${color}1a`,
        color,
        transition: "color 0.3s ease, border-color 0.3s ease, background 0.3s ease",
      }}
    >
      <svg
        width={size / 2}
        height={size / 2}
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          transform: `rotate(${ROTATION[direction]}deg)`,
          transition: "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <path d="M2 4l4 4 4-4" />
      </svg>
    </span>
  );
}
