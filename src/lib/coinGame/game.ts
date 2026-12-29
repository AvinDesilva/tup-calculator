/** The coin game on the glass while the reels turn. Coins fall from a chute the
 *  player aims, bounce through pegs and stack up. A full stack pays out and
 *  empties; everything else stays where it is for the next spin.
 *  Distances are in drawn pixels, times in seconds. */

export const COLUMNS = 7;
export const FULL = 12; // coins in a full stack
export const STACK_PAYS = 100; // times how many stacks this spin has filled
export const PRIZE_KINDS = 4;
export const STEP = 1 / 60;

const GRAVITY = 210;
const EVERY = 0.085; // between coins
const PRIZE_SHARE = 0.14;
const PRIZE_COINS = 3;
const CHUTE_SPEED = 230;
const TOUCH = 4.5; // how close a coin gets to the middle of a peg

export interface Drop { x: number; y: number; vx: number; vy: number; turn: number; prize: number }
export interface Spark { x: number; y: number; life: number }
export interface Payout { column: number; points: number; life: number }

export interface Game {
  width: number;
  height: number;
  /** Height of one coin on a stack. */
  coin: number;
  stacks: number[];
  /** How far a stack that paid out still has to sink, from 1 to 0. */
  sinking: number[];
  pegs: { x: number; y: number; lit: number }[];
  drops: Drop[];
  sparks: Spark[];
  payouts: Payout[];
  chute: number;
  /** Where the player points the chute, or null to let it wander. */
  aim: number | null;
  sinceCoin: number;
  time: number;
  /** Stacks filled since the reels started turning. */
  filled: number;
  /** Played for its own sake, with no spin on: every stack pays the same, or the bonus would never stop growing. */
  free: boolean;
}

const isStacks = (value: unknown): value is number[] =>
  Array.isArray(value) && value.length === COLUMNS && value.every(n => Number.isInteger(n) && n >= 0 && n < FULL);

export function newGame(stacks?: unknown): Game {
  return {
    width: 0, height: 0, coin: 3,
    stacks: isStacks(stacks) ? [...stacks] : [2, 1, 3, 2, 4, 3, 5],
    sinking: Array(COLUMNS).fill(0),
    pegs: [], drops: [], sparks: [], payouts: [],
    chute: 0, aim: null, sinceCoin: 0, time: 0, filled: 0, free: false,
  };
}

/** Fits the game to its glass. Stacks are kept, and so are coins in the air if nothing changed. */
export function resize(game: Game, width: number, height: number) {
  if (game.width === width && game.height === height) return;
  const scale = game.width ? width / game.width : 0;
  game.chute = scale ? game.chute * scale : width / 2;
  if (game.aim != null) game.aim *= scale;
  game.width = width;
  game.height = height;
  game.coin = Math.max(3, Math.floor((height * 0.45) / FULL));
  game.drops = []; game.sparks = []; game.payouts = []; game.pegs = [];
  const across = Math.max(5, Math.round(width / 16)), gap = width / across;
  for (let y = 20, row = 0; y < height - FULL * game.coin - 9; y += 11, row++) {
    for (let x = row % 2 ? gap : gap / 2; x < width - 2; x += gap) game.pegs.push({ x: Math.round(x), y, lit: 0 });
  }
}

/** The reels start turning again, or stop mattering: the bonus for several stacks starts over. */
export function startSpin(game: Game, free = false) {
  game.filled = 0;
  game.free = free;
}

export const columnAt = (game: Game, x: number) => Math.max(0, Math.min(COLUMNS - 1, Math.floor((x / game.width) * COLUMNS)));
export const middleOf = (game: Game, column: number) => ((column + 0.5) / COLUMNS) * game.width;
const topOf = (game: Game, column: number) => game.height - game.stacks[column] * game.coin;

function land(game: Game, column: number, coins: number, random: () => number): number {
  game.stacks[column] += coins;
  for (let n = 0; n < (coins > 1 ? 6 : 1); n++) {
    game.sparks.push({ x: middleOf(game, column) + (random() - 0.5) * 12, y: topOf(game, column) - random() * 7, life: 1 });
  }
  if (game.stacks[column] < FULL) return 0;
  game.stacks[column] = 0;
  game.sinking[column] = 1;
  game.filled++;
  const points = STACK_PAYS * (game.free ? 1 : game.filled);
  game.payouts.push({ column, points, life: 1 });
  for (let n = 0; n < 14; n++) {
    game.sparks.push({ x: middleOf(game, column) + (random() - 0.5) * 18, y: game.height - random() * FULL * game.coin, life: 0.6 + random() * 0.6 });
  }
  return points;
}

/** Moves the game on by STEP and returns the points it paid. */
export function step(game: Game, random: () => number = Math.random): number {
  const { width } = game;
  let points = 0;
  game.time += STEP;

  const edge = 8;
  const target = Math.max(edge, Math.min(width - edge, game.aim ?? width * (0.5 + 0.4 * Math.sin(game.time * 1.3))));
  const reach = CHUTE_SPEED * STEP;
  game.chute += Math.max(-reach, Math.min(reach, target - game.chute));

  game.sinceCoin += STEP;
  if (game.sinceCoin > EVERY) {
    game.sinceCoin = 0;
    game.drops.push({ x: game.chute + (random() - 0.5) * 3, y: 8, vx: (random() - 0.5) * 14, vy: 20, turn: random() * 6, prize: random() < PRIZE_SHARE ? Math.floor(random() * PRIZE_KINDS) : -1 });
  }

  for (const peg of game.pegs) peg.lit = Math.max(0, peg.lit - STEP * 5);
  game.drops = game.drops.filter(d => {
    d.vy += GRAVITY * STEP;
    d.x += d.vx * STEP;
    d.y += d.vy * STEP;
    d.turn += STEP * 14;
    if (d.x < 3 || d.x > width - 3) { d.vx *= -0.7; d.x = Math.max(3, Math.min(width - 3, d.x)); }
    for (const peg of game.pegs) {
      const dx = d.x - peg.x, dy = d.y - peg.y, away = Math.hypot(dx, dy);
      if (away >= TOUCH || away === 0) continue;
      const nx = dx / away, ny = dy / away, into = d.vx * nx + d.vy * ny;
      d.x = peg.x + nx * TOUCH;
      d.y = peg.y + ny * TOUCH;
      if (into < 0) {
        d.vx -= 1.4 * into * nx - (random() - 0.5) * 16;
        d.vy -= 1.4 * into * ny;
        peg.lit = 1;
      }
    }
    const column = columnAt(game, d.x);
    if (d.y < topOf(game, column) - 2) return true;
    points += land(game, column, d.prize >= 0 ? PRIZE_COINS : 1, random);
    return false;
  });

  game.sparks = game.sparks.filter(s => (s.life -= STEP * 3.2) > 0);
  game.payouts = game.payouts.filter(p => (p.life -= STEP) > 0);
  game.sinking = game.sinking.map(s => Math.max(0, s - STEP * 2.6));
  return points;
}
