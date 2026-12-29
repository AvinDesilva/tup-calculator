import { describe, expect, it } from "vitest";
import { reelFaces } from "./faces.ts";

const values = (r: Parameters<typeof reelFaces>[0]) => reelFaces(r).map(f => f.value);

describe("reelFaces", () => {
  it("shows the payback in two digits and the verdict's symbol", () => {
    expect(values({ payback: 14, paybackNote: null, verdict: "stretched" })).toEqual(["1", "4", "lemon"]);
  });

  it("dims the leading zero so 7 doesn't read as a two-digit number", () => {
    const faces = reelFaces({ payback: 7, paybackNote: null, verdict: "strong_buy" });
    expect(faces.map(f => f.value)).toEqual(["0", "7", "gem"]);
    expect(faces[0].dim).toBe(true);
    expect(faces[1].dim).toBeUndefined();
  });

  it("keeps 30+ apart from a payback of exactly 30", () => {
    expect(values({ payback: null, paybackNote: null, verdict: "avoid" })).toEqual(["3", "0", "+"]);
    expect(values({ payback: 30, paybackNote: null, verdict: "avoid" })).toEqual(["3", "0", "skull"]);
  });

  it("shows N/A when payback can't be calculated, whatever the verdict says", () => {
    expect(values({ payback: null, paybackNote: "No market value", verdict: "avoid" })).toEqual(["N", "/", "A"]);
  });

  it("spells TUP while idle", () => {
    expect(values(null)).toEqual(["T", "U", "P"]);
  });
});
