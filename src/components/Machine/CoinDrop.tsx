import { useEffect, useRef } from "react";
import { C } from "../../lib/theme.ts";
import { ICON_PATHS } from "./PixelIcon.tsx";
import type { IconName } from "./PixelIcon.tsx";

const PIXEL = 3; // CSS px to a drawn pixel
const STEP = 1 / 60; // s
const GRAVITY = 210; // drawn px/s²
const COLUMN = 15; // drawn px, room for one stack
const COIN = 3; // drawn px a coin adds to its stack
const EVERY = 0.085; // s between coins
const PEG_GAP = 15;

const GOLD = ["#6b430c", "#b9791a", "#ffb52e", "#ffe2a0"];
const PEG = ["#3a3129", "#8a7a63"];
/** Prizes that drop among the coins, in their verdict colours. */
const PRIZES: [IconName, string][] = [["gem", C.good], ["cherry", C.accentAlt], ["bell", C.warn], ["lemon", C.bad]];

interface Drop { x: number; y: number; vx: number; vy: number; turn: number; prize: number }
interface Spark { x: number; y: number; life: number }

/** Coins fall through pegs and stack up into a bar chart. When a stack is
 *  full the tray opens and it starts again. */
function startCoinDrop(canvas: HTMLCanvasElement, still: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const prizePaths = PRIZES.map(([name]) => new Path2D(ICON_PATHS[name]));

  let width = 0, height = 0, full = 0;
  let stacks: number[] = [];
  let pegs: { x: number; y: number; lit: number }[] = [];
  let drops: Drop[] = [];
  let sparks: Spark[] = [];
  let sinceCoin = 0, tray = 0; // tray: px the stacks have dropped, 0 while shut

  const layout = () => {
    width = canvas.width = Math.max(1, Math.round(canvas.clientWidth / PIXEL));
    height = canvas.height = Math.max(1, Math.round(canvas.clientHeight / PIXEL));
    const columns = Math.max(3, Math.floor(width / COLUMN));
    full = Math.max(4, Math.floor((height * 0.5) / COIN));
    // Start part full, climbing to the right like a good chart
    stacks = Array.from({ length: columns }, (_, i) => Math.round(full * (still ? 0.25 + 0.65 * (i / columns) : 0.08 + 0.3 * (i / columns)) + (i % 3)));
    drops = []; sparks = []; tray = 0; pegs = [];
    for (let y = 14, row = 0; y < height * 0.46; y += 11, row++) {
      for (let x = row % 2 ? PEG_GAP : PEG_GAP / 2; x < width; x += PEG_GAP) pegs.push({ x: Math.round(x), y: Math.round(y), lit: 0 });
    }
  };
  const columnAt = (x: number) => Math.max(0, Math.min(stacks.length - 1, Math.floor((x / width) * stacks.length)));
  const middleOf = (i: number) => ((i + 0.5) / stacks.length) * width;

  const step = () => {
    sinceCoin += STEP;
    if (sinceCoin > EVERY && !tray) {
      sinceCoin = 0;
      drops.push({ x: width * (0.1 + 0.85 * Math.random()), y: -6, vx: (Math.random() - 0.4) * 30, vy: 20, turn: Math.random() * 6, prize: Math.random() < 0.14 ? Math.floor(Math.random() * PRIZES.length) : -1 });
    }
    for (const peg of pegs) peg.lit = Math.max(0, peg.lit - STEP * 5);
    for (const d of drops) {
      d.vy += GRAVITY * STEP;
      d.x += d.vx * STEP;
      d.y += d.vy * STEP;
      d.turn += STEP * 14;
      if (d.x < 3 || d.x > width - 3) { d.vx = -d.vx * 0.7; d.x = Math.max(3, Math.min(width - 3, d.x)); }
      for (const peg of pegs) {
        const dx = d.x - peg.x, dy = d.y - peg.y, away = Math.hypot(dx, dy);
        if (away >= 4.5 || away === 0) continue;
        const nx = dx / away, ny = dy / away, into = d.vx * nx + d.vy * ny;
        d.x = peg.x + nx * 4.5;
        d.y = peg.y + ny * 4.5;
        if (into < 0) {
          d.vx -= 1.55 * into * nx - (Math.random() - 0.5) * 22;
          d.vy -= 1.55 * into * ny;
          peg.lit = 1;
        }
      }
    }
    drops = drops.filter(d => {
      const i = columnAt(d.x);
      if (tray || d.y < height - stacks[i] * COIN - 2) return d.y < height + 12;
      stacks[i] += d.prize >= 0 ? 3 : 1; // a prize pays three coins
      for (let n = 0; n < (d.prize >= 0 ? 6 : 1); n++) sparks.push({ x: middleOf(i) + (Math.random() - 0.5) * 12, y: height - stacks[i] * COIN - Math.random() * 7, life: 1 });
      return false;
    });
    sparks = sparks.filter(s => (s.life -= STEP * 3.2) > 0);
    if (!tray && stacks.some(n => n >= full)) tray = 1;
    if (tray) {
      tray += (40 + tray * 5) * STEP;
      if (tray > height * 0.6) { stacks = stacks.map(() => 0); tray = 0; }
    }
  };

  const box = (x: number, y: number, w: number, h: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const paint = () => {
    ctx.clearRect(0, 0, width, height);
    for (const p of pegs) {
      box(p.x - 1, p.y - 1, 3, 3, PEG[0]);
      box(p.x - 1, p.y - 1, 2, 2, p.lit > 0.1 ? GOLD[3] : PEG[1]);
    }
    stacks.forEach((coins, i) => {
      const x = middleOf(i) - 5;
      for (let n = 0; n < coins; n++) {
        const y = height - (n + 1) * COIN + tray, nudge = (n * 7 + i * 3) % 3 === 0 ? 1 : 0;
        box(x + nudge, y, 10, COIN, GOLD[1]);
        box(x + nudge, y, 10, 1, n === coins - 1 ? GOLD[3] : GOLD[2]);
        box(x + nudge + 8, y + 1, 2, COIN - 1, GOLD[0]);
      }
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
  };

  layout();
  paint();
  const observer = new ResizeObserver(() => { layout(); paint(); });
  observer.observe(canvas);
  let frame = 0, last = performance.now(), owed = 0;
  const tick = (now: number) => {
    owed = Math.min(0.1, owed + (now - last) / 1000);
    last = now;
    for (; owed >= STEP; owed -= STEP) step();
    paint();
    frame = requestAnimationFrame(tick);
  };
  if (!still) frame = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(frame); observer.disconnect(); };
}

/** What the glass shows while the reels turn. Decorative: the plate under the
 *  reels says how the search is going. */
export function CoinDrop({ caption }: { caption?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => canvas.current ? startCoinDrop(canvas.current, window.matchMedia("(prefers-reduced-motion: reduce)").matches) : undefined, []);
  return (
    <div className="coin-drop" aria-hidden="true">
      <canvas ref={canvas} />
      {caption && <p>{caption}</p>}
    </div>
  );
}
