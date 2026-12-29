import { describe, expect, it } from "vitest";
import { COLUMNS, FULL, STACK_PAYS, middleOf, newGame, resize, startSpin, step } from "./game.ts";

/** The same "random" numbers every time. */
const seeded = (seed = 1) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const play = (game: ReturnType<typeof newGame>, seconds: number, random = seeded()) => {
  let points = 0;
  for (let i = 0; i < seconds * 60; i++) points += step(game, random);
  return points;
};
const onGlass = (stacks?: unknown) => {
  const game = newGame(stacks);
  resize(game, 105, 84);
  return game;
};

describe("coin game", () => {
  it("pays for a full stack, empties only that one, and pays more for the next", () => {
    const game = onGlass(Array(COLUMNS).fill(FULL - 1));
    const middle = middleOf(game, 3);
    game.pegs = [];
    game.drops = [{ x: middle, y: 40, vx: 0, vy: 0, turn: 0, prize: -1 }];
    game.sinceCoin = -10; // no coins from the chute
    expect(play(game, 1)).toBe(STACK_PAYS);
    expect(game.stacks.map((n, i) => i === 3 ? n === 0 : n === FULL - 1)).not.toContain(false);
    game.drops = [{ x: middleOf(game, 0), y: 40, vx: 0, vy: 0, turn: 0, prize: -1 }];
    expect(play(game, 1)).toBe(STACK_PAYS * 2);
  });

  it("pays the same for every stack when played without a spin", () => {
    const game = onGlass(Array(COLUMNS).fill(0));
    startSpin(game, true);
    expect(play(game, 30)).toBe(STACK_PAYS * game.filled);
    expect(game.filled).toBeGreaterThan(3);
  });

  it("starts the bonus over with a new spin but keeps the stacks and the coins in the air", () => {
    const game = onGlass();
    play(game, 2);
    const { stacks, drops } = game;
    game.filled = 3;
    startSpin(game);
    resize(game, 105, 84);
    expect(game.filled).toBe(0);
    expect(game.stacks).toBe(stacks);
    expect(game.drops).toBe(drops);
    expect(drops.length).toBeGreaterThan(0);
  });

  it("rewards aiming: a chute held still fills more stacks than one left alone", () => {
    const total = (aim: number | null) => [1, 2, 3, 4, 5, 6].reduce((sum, seed) => {
      const game = onGlass(Array(COLUMNS).fill(0));
      game.aim = aim;
      play(game, 5, seeded(seed * 991));
      return sum + game.filled;
    }, 0);
    expect(total(52)).toBeGreaterThan(total(null));
  });

  it("keeps every coin inside the glass", () => {
    const game = onGlass();
    for (let i = 0; i < 600; i++) {
      game.aim = i % 200 < 100 ? -50 : 500;
      step(game, Math.random);
      expect(game.drops.every(d => d.x >= 0 && d.x <= 105)).toBe(true);
      expect(game.stacks.every(n => n >= 0 && n < FULL)).toBe(true);
    }
  });

  it("starts afresh from stacks that make no sense", () => {
    for (const bad of [null, "x", [1, 2], Array(COLUMNS).fill(99), Array(COLUMNS).fill(-1)]) {
      expect(newGame(bad).stacks).toEqual(newGame().stacks);
    }
  });
});
