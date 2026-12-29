import { describe, expect, it } from "vitest";
import { placeOf, reachAt, slice } from "./sonar.ts";

describe("placeOf", () => {
  it("puts the metric at the pin first, however far the wheel has been turned", () => {
    expect(placeOf(0, 0, 14)).toBe(0);
    expect(placeOf(3, 3, 14)).toBe(0);
    expect(placeOf(13, -1, 14)).toBe(0);
    expect(placeOf(0, -1, 14)).toBe(1);
    expect(placeOf(2, 31, 14)).toBe(13);
  });
});

describe("reachAt", () => {
  it("is the corner's own reach at each corner, all the way round", () => {
    const reaches = [10, 20, 30, 40, 50];
    reaches.forEach((r, i) => expect(reachAt(reaches, i / 5)).toBeCloseTo(r));
    expect(reachAt(reaches, 1)).toBeCloseTo(10);
  });
  it("follows the straight edge between corners, inside the circle", () => {
    // Halfway along the side of a square with corners 10 away
    expect(reachAt([10, 10, 10, 10], 1 / 8)).toBeCloseTo(10 / Math.SQRT2);
  });
  it("copes with scores of zero", () => {
    expect(reachAt([0, 0, 0], 0.1)).toBe(0);
    expect(reachAt([0, 10, 10], 0.1)).toBe(0);
  });
});

describe("slice", () => {
  it("is empty before the sweep, and the whole circle after it", () => {
    expect(slice(5, 5, 4, 0)).toBe("M5 5z");
    expect(slice(5, 5, 4, 1.2)).toBe("M1 5a4 4 0 1 0 8 0a4 4 0 1 0 -8 0z");
  });
  it("goes clockwise from straight down: a quarter turn points left", () => {
    expect(slice(5, 5, 4, 0.25)).toBe("M5 5V9A4 4 0 0 1 1.00 5.00z");
  });
});
