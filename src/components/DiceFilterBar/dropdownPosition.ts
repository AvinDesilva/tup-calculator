const GAP = 8;

export interface DropdownPlacement {
  /** Viewport y of the list edge that touches the trigger. */
  anchor: number;
  /** True when the list opens above the trigger. */
  up: boolean;
  maxHeight: number;
}

/**
 * Opens a list below its trigger when it fits there, otherwise on whichever
 * side has more room, so choosing an option never means scrolling the page.
 */
export function placeDropdown(
  trigger: { top: number; bottom: number },
  viewportHeight: number,
  listHeight: number,
): DropdownPlacement {
  const below = viewportHeight - trigger.bottom - GAP;
  const above = trigger.top - GAP;
  const up = below < listHeight && above > below;
  return { anchor: up ? trigger.top : trigger.bottom, up, maxHeight: Math.max(0, Math.min(listHeight, up ? above : below)) };
}
