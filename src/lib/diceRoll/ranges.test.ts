import { describe, it, expect } from "vitest";
import { matchesTupRange, TUP_RANGE_ORDER } from "./ranges.ts";

describe("matchesTupRange", () => {
  it("puts every payback in exactly one range", () => {
    const rangeOf = (years: number) => TUP_RANGE_ORDER.filter(r => matchesTupRange(years, [r])).join();
    expect([1, 7, 8, 9, 10, 12, 13, 15, 16, 30].map(rangeOf)).toEqual(
      ["≤7", "≤7", "8–9", "8–9", "10–12", "10–12", "13–15", "13–15", "15+", "15+"]);
  });
  it("takes 5 to 17 years when nothing is selected", () => {
    expect([4, 5, 17, 18].map(years => matchesTupRange(years, []))).toEqual([false, true, true, false]);
  });
  it("never matches a stock that doesn't pay back", () => {
    expect(matchesTupRange(null, ["15+"])).toBe(false);
  });
});
