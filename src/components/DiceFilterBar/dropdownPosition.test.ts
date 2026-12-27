import { describe, it, expect } from "vitest";
import { placeDropdown } from "./dropdownPosition.ts";

describe("placeDropdown", () => {
  it("opens downwards when the list fits", () => {
    expect(placeDropdown({ top: 100, bottom: 120 }, 800, 240)).toEqual({ anchor: 120, up: false, maxHeight: 240 });
  });
  it("opens upwards near the bottom of the screen", () => {
    expect(placeDropdown({ top: 700, bottom: 720 }, 800, 240)).toEqual({ anchor: 700, up: true, maxHeight: 240 });
  });
  it("shrinks to the roomier side when it fits neither", () => {
    expect(placeDropdown({ top: 150, bottom: 170 }, 300, 240)).toEqual({ anchor: 150, up: true, maxHeight: 142 });
    expect(placeDropdown({ top: 80, bottom: 100 }, 300, 240)).toEqual({ anchor: 100, up: false, maxHeight: 192 });
  });
});
