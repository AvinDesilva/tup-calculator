import { describe, expect, it } from "vitest";
import { pathOf, spotAt } from "./trace.ts";

const line = [null, { x: 0, y: 10 }, { x: 10, y: 20 }, null, { x: 30, y: 0 }, { x: 40, y: 4 }];

describe("pathOf", () => {
  it("joins the points and lifts the pen over a gap", () => {
    expect(pathOf(line)).toBe("M0 10L10 20M30 0L40 4");
  });
  it("draws nothing without points", () => expect(pathOf([null, null])).toBe(""));
});

describe("spotAt", () => {
  it("finds the height between two points", () => expect(spotAt(line, 5)).toEqual({ x: 5, y: 15 }));
  it("is null outside the line and in its gaps", () => {
    expect(spotAt(line, -1)).toBeNull();
    expect(spotAt(line, 20)).toBeNull();
    expect(spotAt(line, 41)).toBeNull();
  });
});
