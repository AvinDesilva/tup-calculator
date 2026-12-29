// Draws the reel symbols, one per verdict (src/assets/symbol-*.png), 32 × 32 each.
// Run with: node scripts/make-symbols.mjs
import { writePng } from "./png.mjs";

const N = 32;
const INK = [26, 20, 16];
// Body colours are the verdict colours in src/lib/constants.ts
const BODY = { gem: "#10d97e", cherry: "#00BFA5", bell: "#f5a020", lemon: "#e85a3a", horseshoe: "#f5a020", skull: "#FF4D00" };
const LEAF = "#5d9e35", WOOD = "#7a5230", WHITE = [255, 252, 238];

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
/** Five tones, shadow to highlight. Shadows lean cold and highlights warm. */
const ramp = h => {
  const c = hex(h);
  return [mix(c, [24, 8, 30], 0.66), mix(c, [32, 10, 28], 0.36), c, mix(c, [255, 236, 170], 0.38), mix(c, [255, 250, 225], 0.74)];
};
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
/** A tone for a light level from 0 to 1, dithered a little where two tones meet. */
const tone = (tones, light, x, y) => {
  const v = Math.max(0, Math.min(0.999, light)) * tones.length + ((BAYER[y % 4][x % 4] + 0.5) / 16 - 0.5) * 0.45;
  return tones[Math.max(0, Math.min(tones.length - 1, Math.floor(v)))];
};

function canvas() {
  const px = Array.from({ length: N }, () => Array(N).fill(null));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N && c) px[y][x] = c; };
  /** Calls paint for every pixel, with its centre. */
  const fill = paint => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(x, y, paint(x + 0.5, y + 0.5, x, y)); };
  const dots = (list, c) => list.forEach(([x, y]) => set(x, y, c));
  /** Dark line round everything drawn so far. */
  const outline = () => {
    const solid = px.map(row => row.map(Boolean));
    fill((_, __, x, y) => !solid[y][x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => solid[y + dy]?.[x + dx]) ? INK : null);
  };
  return { px, set, fill, dots, outline };
}

/** Light on a ball or egg, lit from the top left. Null outside it. */
function ball(x, y, cx, cy, rx, ry = rx, turn = 0) {
  const c = Math.cos(turn), s = Math.sin(turn);
  const u = ((x - cx) * c + (y - cy) * s) / rx, v = (-(x - cx) * s + (y - cy) * c) / ry;
  const d = u * u + v * v;
  if (d > 1) return null;
  const nx = u * c - v * s, ny = u * s + v * c;
  return 0.06 + 0.84 * Math.max(0, nx * -0.5 + ny * -0.58 + Math.sqrt(1 - d) * 0.64);
}

function leaf(g, cx, cy, rx, ry, turn) {
  const tones = ramp(LEAF);
  g.fill((x, y, i, j) => {
    const light = ball(x, y, cx, cy, rx, ry, turn);
    if (light == null) return null;
    const along = -(x - cx) * Math.sin(turn) + (y - cy) * Math.cos(turn);
    return Math.abs(along) < 0.5 ? tones[0] : tone(tones, along < 0 ? light + 0.1 : light - 0.15, i, j);
  });
}

const draw = {
  cherry(g, t) {
    const stem = ramp(WOOD);
    for (const [x0, y0, bx, by] of [[9, 17, 11, 8], [23, 18, 22, 10]]) {
      for (let k = 0; k <= 1; k += 0.02) {
        const x = (1 - k) ** 2 * x0 + 2 * k * (1 - k) * bx + k * k * 19, y = (1 - k) ** 2 * y0 + 2 * k * (1 - k) * by + k * k * 3;
        g.set(Math.floor(x), Math.floor(y), stem[3]);
        g.set(Math.floor(x) + 1, Math.floor(y), stem[1]);
      }
    }
    leaf(g, 25, 5.5, 5.6, 2.9, 0.35);
    for (const [cx, cy] of [[9, 22], [23, 23]]) {
      g.fill((x, y, i, j) => {
        const light = ball(x, y, cx, cy, 7.4);
        if (light == null) return null;
        const rim = Math.hypot(x - cx, y - cy) > 5.6 && x > cx && y > cy; // light bounced off the floor
        return rim ? t[2] : tone(t, light, i, j);
      });
      g.dots([[cx - 1, cy - 7], [cx, cy - 7], [cx, cy - 6]], t[0]); // where the stem goes in
      g.dots([[cx - 5, cy - 3], [cx - 4, cy - 4], [cx - 4, cy - 3], [cx - 5, cy - 2]], WHITE);
    }
  },

  gem(g, t) {
    const A = [2, 12], B = [8, 4], C = [16, 4], D = [24, 4], E = [30, 12], F = [10, 12], G = [22, 12], P = [16, 29];
    const facets = [[A, B, F, 3], [B, C, F, 4], [C, F, G, 3], [C, D, G, 2], [D, E, G, 1], [A, F, P, 2], [F, [16, 12], P, 3], [[16, 12], G, P, 2], [G, E, P, 0]];
    const side = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
    g.fill((x, y, i, j) => {
      for (const [a, b, c, k] of facets) {
        const s = [side(a, b, x, y), side(b, c, x, y), side(c, a, x, y)];
        if (s.every(v => v >= -0.01) || s.every(v => v <= 0.01)) return tone(t, (k + 0.5) / 5 + (y > 12 ? (18 - y) / 90 : 0), i, j);
      }
      return null;
    });
    for (let x = 3; x < 29; x++) g.set(x, 12, x < 20 ? t[4] : t[3]); // the girdle
    const line = (a, b, c) => { for (let k = 0; k <= 1; k += 0.02) g.set(Math.floor(a[0] + (b[0] - a[0]) * k), Math.floor(a[1] + (b[1] - a[1]) * k), c); };
    line(F, [15.5, 27], t[4]); line([21.5, 12], [16.5, 27], t[1]);
    line([8, 5], [10, 11], t[4]); line([15, 5], [11, 11], t[4]); line([16, 5], [21, 11], t[4]);
    g.dots([[6, 6], [6, 7], [6, 8], [6, 9], [6, 10], [4, 8], [5, 8], [7, 8], [8, 8], [19, 15], [19, 16], [19, 17], [18, 16], [20, 16]], WHITE);
  },

  bell(g, t) {
    const half = y => y < 5 ? 0 : y < 8 ? 3 + (y - 5) * 1.3 : y < 20 ? 7 + (y - 8) * 0.18 : y < 25 ? 9.2 + ((y - 20) / 5) ** 1.6 * 4.3 : y < 27.5 ? 13.8 : 0;
    g.fill((x, y, i, j) => { const l = ball(x, y, 16, 28, 3.2, 2.8); return l && tone(t, l - 0.22, i, j); }); // clapper
    g.fill((x, y, i, j) => { const d = Math.hypot(x - 16, y - 4); return d < 3.2 && d > 1.2 ? tone(t, 0.7 - (x - 13) / 9, i, j) : null; }); // loop
    g.fill((x, y, i, j) => {
      const w = half(y);
      if (Math.abs(x - 16) >= w) return null;
      const u = (x - 16) / w;
      const light = 0.92 - Math.abs(u + 0.42) * 0.72;
      if (y > 25) return tone(t, light + 0.1 - (y > 26.4 ? 0.3 : 0), i, j);
      if (j === 24) return t[0];
      if (j === 18 || j === 21) return tone(t, light - 0.35, i, j); // engraved bands
      if (j === 19 || j === 20) return (i + j) % 4 === 0 ? t[1] : tone(t, light + 0.14, i, j);
      return tone(t, light, i, j);
    });
    for (let y = 9; y < 17; y++) g.dots([[11, y], ...(y < 14 ? [[12, y]] : [])], y < 15 ? WHITE : t[4]);
    g.dots([[21, 13], [20, 14], [21, 15], [20, 16]], t[0]); // a crack
  },

  lemon(g, t) {
    const turn = -0.42, at = (r, off) => [16 + r * Math.cos(turn) - off * Math.sin(turn), 18 + r * Math.sin(turn) + off * Math.cos(turn)];
    leaf(g, 21, 6.4, 6, 3, -0.3);
    for (const r of [-12, 12]) g.fill((x, y, i, j) => { const [cx, cy] = at(r, 0); const l = ball(x, y, cx, cy, 3.6, 2.9, turn); return l && tone(t, l - 0.08, i, j); });
    g.fill((x, y, i, j) => { const l = ball(x, y, 16, 18, 12, 9, turn); return l && tone(t, l, i, j); });
    // Pores in the peel
    for (const [r, o] of [[-6, 3], [-3, 5], [-2, 1], [1, 4], [2, -2], [4, 6], [5, 1], [6, -4], [8, 3], [-7, -1], [0, -5], [9, -1]]) {
      const [x, y] = at(r, o);
      g.set(Math.floor(x), Math.floor(y), t[1]);
      g.set(Math.floor(x), Math.floor(y) + 1, t[3]);
    }
    g.dots([[9, 15], [10, 14], [11, 13], [12, 13], [10, 15], [11, 14], [13, 12]], WHITE);
    g.dots([[4, 22], [3, 23], [4, 24]], t[0]);
    g.dots([[15, 9], [15, 8], [16, 7], [16, 8]], hex(WOOD));
  },

  horseshoe(g, t) {
    // Distance from the middle of the iron, which is an arch open at the top
    const iron = (x, y) => y > 17 ? Math.hypot(x - 16, (y - 17) * 1.02) : Math.abs(x - 16) + (17 - y) ** 2 * 0.018;
    g.fill((x, y, i, j) => {
      const d = iron(x, y);
      if (y < 3 || d < 6 || d > 13) return null;
      const across = (d - 6) / 7; // 0 at the inner edge
      const lit = x < 16 ? across : 1 - across;
      let light = 0.42 + (lit - 0.5) * 0.55 - (y - 14) / 60;
      if (Math.abs(across - 0.5) < 0.13) light -= 0.34; // the groove
      return tone(t, light + (y < 5 ? 0.25 : 0), i, j);
    });
    for (const [x, y] of [[6, 8], [5, 13], [6, 19], [10, 24], [25, 8], [26, 13], [25, 19], [21, 24]]) {
      g.dots([[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].filter(([a]) => a < 32), INK); // nail holes
      g.set(x, y + 2, t[4]); g.set(x + 1, y + 2, t[3]);
    }
    g.dots([[4, 5], [4, 6], [3, 10], [3, 11], [3, 12], [3, 15], [3, 16], [4, 20]], WHITE);
  },

  skull(g, t) {
    g.fill((x, y, i, j) => { // jaw
      if (y < 20 || y > 29.5 || Math.abs(x - 16) > 7.6 - Math.max(0, y - 27) * 0.8) return null;
      return tone(t, 0.62 - (x - 11) / 26 - (y - 20) / 34, i, j);
    });
    g.fill((x, y, i, j) => { const l = ball(x, y, 16, 13, 13, 11.4); return l && tone(t, l + 0.06, i, j); });
    g.fill((x, y, i, j) => { const l = ball(x, y, 6.5, 19, 3.4, 3) ?? ball(x, y, 25.5, 19, 3.4, 3); return l && tone(t, l - (x > 16 ? 0.25 : 0.05), i, j); }); // cheekbones
    for (const cx of [10.5, 21.5]) {
      g.fill((x, y) => ((x - cx) / 4.3) ** 2 + ((y - 15.2) / 4.2) ** 2 <= 1 ? INK : null);
      g.dots([[cx - 0.5, 15], [cx + 0.5, 15], [cx - 0.5, 16], [cx + 0.5, 16]].map(([x, y]) => [Math.floor(x), y]), t[3]); // embers
      g.set(Math.floor(cx - 0.5), 15, WHITE);
    }
    g.dots([[15, 19], [16, 19], [15, 20], [16, 20], [14, 21], [15, 21], [16, 21], [17, 21]], INK); // nose
    for (let x = 9; x < 23; x++) g.set(x, 24, t[0]);
    for (const x of [10, 13, 16, 19, 22]) for (let y = 24; y < 29; y++) g.set(x, y, INK); // gaps between the teeth
    for (const x of [11, 14, 17, 20]) { g.dots([[x, 25], [x + 1, 25], [x, 26]], WHITE); }
    g.dots([[19, 2], [19, 3], [20, 4], [19, 5], [20, 6], [21, 7], [20, 8], [22, 6], [23, 5]], INK); // a crack
    g.dots([[8, 6], [9, 5], [10, 5], [7, 7], [8, 7], [9, 6]], WHITE);
  },
};

for (const [name, paint] of Object.entries(draw)) {
  const g = canvas();
  paint(g, ramp(BODY[name]));
  g.outline();
  writePng(new URL(`../src/assets/symbol-${name}.png`, import.meta.url), N, (x, y) => g.px[y][x] ? [...g.px[y][x], 255] : [0, 0, 0, 0]);
}
