// Draws the tileable pixel textures the machine is made of (src/assets/*.png).
// Run with: node scripts/make-textures.mjs
import { writePng } from "./png.mjs";

const SIZE = 96;

// Seeded, so running the script again gives the same files
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** draw(put, rnd) paints with put(x, y, [r, g, b, alpha]); edges wrap so the tile repeats. */
function texture(name, seed, draw) {
  const px = Buffer.alloc(SIZE * SIZE * 4);
  const wrap = n => ((Math.round(n) % SIZE) + SIZE) % SIZE;
  const put = (x, y, [r, g, b, a]) => px.set([r, g, b, a], (wrap(y) * SIZE + wrap(x)) * 4);
  draw(put, random(seed));

  writePng(new URL(`../src/assets/${name}.png`, import.meta.url), SIZE, (x, y) => px.subarray((y * SIZE + x) * 4, (y * SIZE + x + 1) * 4));
}

const speckle = (put, rnd, count, colors) => {
  for (let i = 0; i < count; i++) put(rnd() * SIZE, rnd() * SIZE, colors[Math.floor(rnd() * colors.length)]);
};

/** A ragged patch, denser towards its middle. */
const blotch = (put, rnd, radius, colors) => {
  const cx = rnd() * SIZE, cy = rnd() * SIZE;
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) {
      const d = Math.hypot(x, y) / radius;
      if (rnd() > d * 1.15) put(cx + x, cy + y, colors[Math.min(colors.length - 1, Math.floor(d * colors.length))]);
    }
  }
};

const scratch = (put, rnd, light, dark) => {
  let x = rnd() * SIZE, y = rnd() * SIZE;
  const dx = rnd() < 0.5 ? 1 : -1, slope = rnd() * 0.9, length = 6 + rnd() * 20;
  for (let i = 0; i < length; i++) {
    put(x, y, light);
    put(x, y + 1, dark);
    x += dx;
    y += slope;
  }
};

// Transparent, so one tile wears down paint of any colour
texture("grime", 7, (put, rnd) => {
  speckle(put, rnd, 1500, [[0, 0, 0, 46], [0, 0, 0, 80], [255, 220, 170, 14]]);
  for (let i = 0; i < 5; i++) blotch(put, rnd, 4 + rnd() * 8, [[18, 8, 4, 150], [70, 30, 12, 120], [110, 52, 20, 80]]);
  for (let i = 0; i < 13; i++) scratch(put, rnd, [255, 225, 185, 58], [0, 0, 0, 120]);
  for (let i = 0; i < 4; i++) { // drips
    const x = rnd() * SIZE, y = rnd() * SIZE, length = 10 + rnd() * 26;
    for (let j = 0; j < length; j++) put(x + (rnd() < 0.1 ? 1 : 0), y + j, [30, 14, 6, 130 - j * 3]);
  }
});

// The wall behind the machine: stained, chipped tiles
texture("wall", 21, (put, rnd) => {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const joint = y % 24 === 0 || (x + (Math.floor(y / 24) % 2) * 24) % 48 === 0;
      const v = joint ? 5 : 13 + Math.floor(rnd() * 3) * 2;
      put(x, y, [v + 2, v, v - 1, 255]);
    }
  }
  for (let i = 0; i < 6; i++) blotch(put, rnd, 5 + rnd() * 9, [[10, 8, 7, 255], [22, 15, 11, 255]]);
  speckle(put, rnd, 260, [[34, 28, 23, 255], [6, 5, 5, 255]]);
});

// Between two channels: short dashes of warm grey, as on an old television
texture("static", 33, (put, rnd) => {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE;) {
      const v = 14 + Math.floor(rnd() ** 2 * 8) * 22;
      for (let run = 1 + Math.floor(rnd() * 3); run > 0 && x < SIZE; run--, x++) put(x, y, [v + 6, v, v - 8, 255]);
    }
  }
});
