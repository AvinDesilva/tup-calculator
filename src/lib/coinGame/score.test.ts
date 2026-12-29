import { beforeEach, describe, expect, it, vi } from "vitest";

const api = { getScore: vi.fn(), addPoints: vi.fn() };
vi.mock("../api/game.ts", () => api);

/** A fresh browser each time: the score lives in the module and in localStorage. */
const visit = async () => { vi.resetModules(); return import("./score.ts"); };

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
  api.getScore.mockReset().mockResolvedValue(1000);
  api.addPoints.mockReset().mockImplementation((points: number) => Promise.resolve(1000 + points));
});

describe("coin game score", () => {
  it("keeps a guest's points between visits and adds them to the account on sign-in", async () => {
    (await visit()).earn(300);
    const score = await visit();
    expect(score.currentScore()).toBe(300);
    await score.save();
    expect(api.addPoints).not.toHaveBeenCalled();
    await score.signedIn();
    expect(api.addPoints).toHaveBeenCalledExactlyOnceWith(300);
    expect(score.currentScore()).toBe(1300);
    expect((await visit()).currentScore()).toBe(0); // not counted twice
  });

  it("holds on to points that could not be sent", async () => {
    const score = await visit();
    await score.signedIn();
    api.addPoints.mockRejectedValueOnce(new Error("offline"));
    score.earn(200);
    await score.save();
    expect(score.currentScore()).toBe(1200);
    await score.save();
    expect(api.addPoints).toHaveBeenCalledTimes(2);
    expect(score.currentScore()).toBe(1200);
  });

  it("ignores a score that arrives after signing out", async () => {
    const score = await visit();
    const arriving = score.signedIn();
    score.signedOut();
    await arriving;
    expect(score.currentScore()).toBe(0);
  });
});
