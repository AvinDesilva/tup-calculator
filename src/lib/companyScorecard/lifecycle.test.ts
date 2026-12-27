import { describe, it, expect } from "vitest";
import { classifyLifecycle } from "./lifecycle.ts";

/** Revenue of 100 after growing by `growth`% last year. */
const stage = (growth: number, netIncome: number, operatingIncome: number, dividendYield = 0) =>
  classifyLifecycle({ revenueHistory: [100, 100 / (1 + growth / 100)], netIncome, operatingIncome, dividendYield });

describe("lifecycle stage", () => {
  it("profitable companies, by revenue growth", () => {
    expect([30, 20, 10, 2, -2, -10].map(g => stage(g, 10, 12))).toEqual(
      ["high_growth", "high_growth", "mature_growth", "mature_stable", "decline", "decline"]);
    expect(stage(30, 1, 5)).toBe("young_growth"); // thin margin
    expect(stage(-2, 10, 20, 2)).toBe("mature_stable"); // high margin and a dividend
  });
  it("loss-making companies", () => {
    expect([30, 2, -10].map(g => stage(g, -5, -5))).toEqual(["young_growth", "startup", "decline"]);
    expect([18, 10, 2].map(g => stage(g, -5, 12))).toEqual(["high_growth", "mature_growth", "mature_stable"]); // one-off loss
    expect(stage(2, -5, -5, 3)).toBe("mature_stable");
  });
  it("uses three-year growth when it can", () => {
    expect(classifyLifecycle({ revenueHistory: [133.1, 200, 110, 100], netIncome: 10, operatingIncome: 20 })).toBe("mature_growth");
    expect(classifyLifecycle({ revenueHistory: [100], netIncome: 10, operatingIncome: 20 })).toBeNull();
  });
});
