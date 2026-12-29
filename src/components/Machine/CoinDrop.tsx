import { useEffect, useRef } from "react";
import { useCoinScore } from "../../hooks/useCoinScore.ts";
import { COLUMNS, FULL, STEP, middleOf, newGame, resize, startSpin, step } from "../../lib/coinGame/game.ts";
import { earn, keepStacks, keptStacks, save } from "../../lib/coinGame/score.ts";
import { C } from "../../lib/theme.ts";
import { ICON_PATHS } from "./PixelIcon.tsx";
import type { IconName } from "./PixelIcon.tsx";

const GOLD = ["#6b430c", "#b9791a", "#ffb52e", "#ffe2a0"];
const PEG = ["#3a3129", "#8a7a63"];
/** Prizes that drop among the coins, in their verdict colours. Each counts as three coins. */
const PRIZES: [IconName, string][] = [["gem", C.good], ["cherry", C.accentAlt], ["bell", C.warn], ["lemon", C.bad]];
const KEEP_MS = 15_000;
const KEY_STEP = 0.12; // share of the glass an arrow key moves the chute

// One game for the whole visit, so each spin goes on where the last one stopped
const game = newGame(keptStacks());

/** Runs and draws the game on a canvas until it is stopped. */
function runCoinGame(canvas: HTMLCanvasElement, still: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const prizePaths = PRIZES.map(([name]) => new Path2D(ICON_PATHS[name]));

  const layout = () => {
    // Drawn pixels as big as the glass allows, but always room for the pegs and full stacks
    const pixel = Math.max(1.5, Math.min(canvas.clientWidth / 105, canvas.clientHeight / 78));
    const width = Math.max(1, Math.round(canvas.clientWidth / pixel)), height = Math.max(1, Math.round(canvas.clientHeight / pixel));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    resize(game, width, height);
  };

  const box = (x: number, y: number, w: number, h: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const paint = () => {
    const { width, height, coin, stacks, pegs, drops, sparks } = game;
    ctx.clearRect(0, 0, width, height);
    // The line a stack has to reach
    for (let x = 1; x < width; x += 6) box(x, height - FULL * coin - 1, 3, 1, "#6b430c");
    for (const p of pegs) {
      box(p.x - 1, p.y - 1, 3, 3, PEG[0]);
      box(p.x - 1, p.y - 1, 2, 2, p.lit > 0.1 ? GOLD[3] : PEG[1]);
    }
    const wide = Math.min(16, Math.floor(width / COLUMNS) - 4);
    const drawStack = (column: number, coins: number, sunk: number) => {
      const x = middleOf(game, column) - wide / 2;
      for (let n = 0; n < coins; n++) {
        const y = height - (n + 1) * coin + sunk, nudge = (n * 7 + column * 3) % 3 === 0 ? 1 : 0;
        box(x + nudge, y, wide, coin, GOLD[1]);
        box(x + nudge, y, wide, 1, n === coins - 1 || sunk ? GOLD[3] : GOLD[2]);
        box(x + nudge + wide - 2, y + 1, 2, coin - 1, GOLD[0]);
      }
    };
    stacks.forEach((coins, column) => {
      drawStack(column, coins, 0);
      const left = game.sinking[column];
      if (left > 0) drawStack(column, FULL, Math.round((1 - left) ** 2 * (FULL * coin + 4)));
    });
    for (const d of drops) {
      if (d.prize >= 0) {
        ctx.save();
        ctx.translate(Math.round(d.x) - 6, Math.round(d.y) - 6);
        ctx.fillStyle = PRIZES[d.prize][1];
        ctx.fill(prizePaths[d.prize]);
        ctx.restore();
        continue;
      }
      // A coin seen turning: full face, half, edge
      const half = [3, 2, 1, 2][Math.floor(d.turn) % 4];
      box(d.x - half, d.y - 2, half * 2 + 1, 5, GOLD[1]);
      box(d.x - Math.max(0, half - 1), d.y - 3, Math.max(0, half - 1) * 2 + 1, 7, GOLD[1]);
      box(d.x - half, d.y - 1, half * 2, 3, GOLD[2]);
      box(d.x - half, d.y - 1, 1, 2, GOLD[3]);
    }
    for (const s of sparks) {
      box(s.x, s.y, 1, 1, "#fff6dd");
      if (s.life > 0.5) { box(s.x - 1, s.y, 3, 1, GOLD[3]); box(s.x, s.y - 1, 1, 3, GOLD[3]); }
    }
    // The chute, brighter while someone is aiming it
    const at = Math.round(game.chute), metal = game.aim == null ? PEG[1] : GOLD[2];
    box(at - 7, 0, 15, 4, PEG[0]);
    box(at - 7, 0, 15, 1, metal);
    box(at - 5, 4, 11, 3, PEG[0]);
    box(at - 5, 4, 1, 3, metal);
    box(at + 5, 4, 1, 3, metal);
    ctx.font = `8px "Press Start 2P"`;
    ctx.textAlign = "center";
    for (const p of game.payouts) {
      const x = Math.max(18, Math.min(width - 18, middleOf(game, p.column)));
      const y = Math.round(height - FULL * coin - 4 - (1 - p.life) * 10);
      ctx.fillStyle = "#070605";
      ctx.fillText(`+${p.points}`, x + 1, y + 1);
      ctx.fillStyle = p.life > 0.8 ? "#fff6dd" : GOLD[2];
      ctx.fillText(`+${p.points}`, x, y);
    }
  };

  game.aim = null;
  layout();
  paint();
  const observer = new ResizeObserver(() => { layout(); paint(); });
  observer.observe(canvas);

  const aimAt = (e: PointerEvent) => {
    if (e.type === "pointermove" && e.pointerType === "touch" && e.buttons === 0) return;
    const { left, width } = canvas.getBoundingClientRect();
    game.aim = ((e.clientX - left) / width) * game.width;
  };
  const onKey = (e: KeyboardEvent) => {
    const way = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!way || (e.target instanceof Element && e.target.closest("input, select, textarea"))) return;
    e.preventDefault();
    game.aim = Math.max(0, Math.min(game.width, (game.aim ?? game.chute) + way * KEY_STEP * game.width));
  };

  // A long game shouldn't be lost with the tab
  const keep = () => { keepStacks(game.stacks); save(); };
  const keeping = setInterval(keep, KEEP_MS);

  let frame = 0, last = performance.now(), owed = 0;
  const tick = (now: number) => {
    owed = Math.min(0.1, owed + (now - last) / 1000);
    last = now;
    let points = 0;
    for (; owed >= STEP; owed -= STEP) points += step(game);
    if (points) {
      earn(points);
      navigator.vibrate?.(20);
    }
    paint();
    frame = requestAnimationFrame(tick);
  };
  if (!still) {
    frame = requestAnimationFrame(tick);
    canvas.addEventListener("pointerdown", aimAt);
    canvas.addEventListener("pointermove", aimAt);
    window.addEventListener("keydown", onKey);
  }
  return () => {
    cancelAnimationFrame(frame);
    clearInterval(keeping);
    observer.disconnect();
    window.removeEventListener("keydown", onKey);
    canvas.removeEventListener("pointerdown", aimAt);
    canvas.removeEventListener("pointermove", aimAt);
    keep();
  };
}

/** The game on the glass while the reels turn, or for as long as someone likes
 *  (`free`): aim the chute and fill the stacks. */
export function CoinDrop({ caption, free = false }: { caption?: string; free?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const score = useCoinScore();
  // Someone who asked for the game wants it to move
  const still = !free && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => startSpin(game, free), [free]);
  useEffect(() => canvas.current ? runCoinGame(canvas.current, still) : undefined, [still]);
  return (
    <div className="coin-drop">
      <canvas ref={canvas} role="img" aria-label="Coin game. Aim the chute with the left and right arrow keys: every full stack of coins adds to your score." />
      <p className="coin-score"><span>Score</span> {score.toLocaleString("en-US")}</p>
      {caption && <p className="coin-caption">{caption}</p>}
    </div>
  );
}
