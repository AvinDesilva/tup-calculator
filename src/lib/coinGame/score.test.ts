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

  it("adds up the points of two open tabs", async () => {
    const a = await visit(), b = await visit();
    a.earn(5000);
    b.earn(100);
    expect((await visit()).currentScore()).toBe(5100);
  });

  it("sends waiting points once, though two tabs both have them", async () => {
    let last = Promise.resolve();
    vi.stubGlobal("navigator", { locks: { request: (_: string, send: () => Promise<void>) => (last = last.then(send)) } });
    let onServer = 1000;
    api.getScore.mockImplementation(() => Promise.resolve(onServer));
    api.addPoints.mockImplementation((points: number) => Promise.resolve(onServer += points));
    (await visit()).earn(500);
    const a = await visit(), b = await visit();
    await Promise.all([a.signedIn(), b.signedIn()]);
    expect(onServer).toBe(1500);
    await b.otherTabChanged("tup_coin_game");
    expect(a.currentScore()).toBe(1500);
    expect(b.currentScore()).toBe(1500);
    vi.unstubAllGlobals();
  });

  it("still counts when the browser refuses to store anything", async () => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw new Error("full"); } });
    const score = await visit();
    score.earn(100);
    score.earn(200);
    expect(score.currentScore()).toBe(300);
  });
});
