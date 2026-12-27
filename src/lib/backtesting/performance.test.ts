import { describe, it, expect } from "vitest";
import { calcEarningsAccuracy } from "./performance.ts";

describe("calcEarningsAccuracy", () => {
  it("scores a perfect prediction as 1", () => {
    expect(calcEarningsAccuracy(10, 1, 1.1 ** 3)).toBeCloseTo(1);
  });
  it("has no score when earnings turned into a loss (Shell, 2017 to 2020)", () => {
    expect(calcEarningsAccuracy(10, 1.58, -2.78)).toBeNull();
  });
});
