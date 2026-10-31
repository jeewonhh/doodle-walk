/**
 * Plants and containers, ported 1:1 from prototypes/doodle-garden.html.
 *
 * Every plant is a pure function of growth `g` (0..1) and sway `s` (dp),
 * so the same plant always looks the same at the same growth. Upright plants
 * grow up from the soil line `y`; hanging plants grow down from the basket rim.
 */
import { Doodle, Pt, clamp, hash, part } from './doodle';

export type PlantDraw = (d: Doodle, x: number, y: number, g: number, s: number, seed: number) => void;
export interface PlantKind { draw: PlantDraw; leaves: number; hanging: boolean }

// ---------- containers ----------
export function pot(d: Doodle, x: number, y: number, w: number, seed: number) {
  const h = w * 0.8;
  d.shape([[x - w / 2, y - h], [x + w / 2, y - h], [x + w * 0.36, y], [x - w * 0.36, y]], seed, 'clay');
  d.shape([[x - w / 2 - 3, y - h - 8], [x + w / 2 + 3, y - h - 8], [x + w / 2 + 3, y - h], [x - w / 2 - 3, y - h]], seed + 5, 'clay');
  return y - h - 8; // soil line
}

/** Hook at (x, y); returns the y of the bowl rim. */
export function basket(d: Doodle, x: number, y: number, seed: number) {
  const by = y + 46, w = 26;
  d.line([[x, y], [x - w, by]], seed);
  d.line([[x, y], [x + w, by]], seed + 2);
  d.line([[x, y], [x, by]], seed + 4);
  const pts: Pt[] = [];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; pts.push([x + Math.cos(a) * w, by + Math.sin(a) * 18]); }
  d.shape(pts, seed + 6, 'clay');
  return by;
}

export function shelf(d: Doodle, W: number, y: number, seed: number) {
  d.line([[8, y], [W * 0.5, y + 1], [W - 8, y]], seed);
  d.line([[8, y + 7], [W * 0.5, y + 8], [W - 8, y + 7]], seed + 3);
  for (const fx of [0.14, 0.86]) d.line([[W * fx, y + 7], [W * fx, y + 26], [W * fx + 16, y + 7]], seed + fx * 10);
}

export function rail(d: Doodle, W: number, y: number, seed: number) {
  d.line([[0, y], [W * 0.5, y + 1.5], [W, y]], seed);
}

// ---------- upright plants ----------
const sprout: PlantDraw = (d, x, y, g, s, seed) => {
  const h = 14 + g * 120, n = 12, pts: Pt[] = [];
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([x + Math.sin(u * 2.2 + seed) * 6 * u + s * u * u, y - h * u]); }
  d.line(pts, seed);
  const cnt = g * 10;
  for (let j = 0; j < Math.ceil(cnt); j++) {
    const u = (j + 1) / (Math.ceil(cnt) + 0.6), i = Math.min(n, Math.round(u * n)), side = j % 2 ? 1 : -1;
    const size = clamp(cnt - j) * (16 - u * 5);
    d.leaf(pts[i][0], pts[i][1], side > 0 ? -0.55 : Math.PI + 0.55, size, seed + j * 9);
  }
  d.leaf(pts[n][0], pts[n][1], -Math.PI / 2 + s * 0.02, 6 + g * 6, seed + 99);
};

const cactus: PlantDraw = (d, x, y, g, _s, seed) => {
  const h = 16 + part(g, 0, 0.6) * 70, w = 9;
  d.shape([[x - w, y], [x - w, y - h + w], [x - w * 0.7, y - h + 2], [x, y - h - 2], [x + w * 0.7, y - h + 2], [x + w, y - h + w], [x + w, y]], seed, 'leaf');
  for (let i = 1; i < h / 12; i++) {
    d.line([[x - w - 3, y - i * 12], [x - w + 1, y - i * 12 - 1]], seed + i);
    d.line([[x + w - 1, y - i * 12 - 4], [x + w + 3, y - i * 12 - 5]], seed + i + 50);
  }
  const arm = (side: number, start: number, a: number, b: number) => {
    const k = part(g, a, b); if (k <= 0) return;
    const ay = y - h * start, out = 10 + 8 * k, up = 26 * k;
    d.shape([[x + side * w, ay], [x + side * (w + out), ay], [x + side * (w + out), ay - up], [x + side * (w + out - 8), ay - up - 2], [x + side * (w + out - 9), ay - 8], [x + side * w, ay - 8]], seed + side * 7, 'leaf');
  };
  arm(-1, 0.45, 0.35, 0.7);
  arm(1, 0.65, 0.55, 0.85);
  const f = part(g, 0.85, 1);
  if (f > 0) for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    d.shape(d.loopPts(x + Math.cos(a) * 4 * f, y - h - 4 + Math.sin(a) * 3 * f, 3.5 * f, 3 * f, seed + i, 10), seed + i * 3, 'clay');
  }
};

const tulip: PlantDraw = (d, x, y, g, s, seed) => {
  const h = 12 + part(g, 0, 0.7) * 95, tx = x + s * 0.8, ty = y - h;
  d.line([[x, y], [x + s * 0.2 + 2, y - h * 0.5], [tx, ty]], seed);
  d.leaf(x, y - 2, -Math.PI / 2 - 0.5, 10 + g * 38, seed + 4, 0.28);
  d.leaf(x, y - 2, -Math.PI / 2 + 0.45, 8 + g * 30, seed + 8, 0.28);
  const b = part(g, 0.35, 1), open = part(g, 0.75, 1), r = 4 + b * 9;
  if (b <= 0) return;
  d.shape([
    [tx - r * (1 + open * 0.5), ty - r * 1.6], [tx - r * 0.4, ty - r * (1.1 - open * 0.3)], [tx, ty - r * 1.7],
    [tx + r * 0.4, ty - r * (1.1 - open * 0.3)], [tx + r * (1 + open * 0.5), ty - r * 1.6], [tx + r * 0.8, ty], [tx - r * 0.8, ty],
  ], seed + 11, 'clay');
};

const fern: PlantDraw = (d, x, y, g, s, seed) => {
  const n = 5;
  for (let f = 0; f < n; f++) {
    const ang = -Math.PI / 2 + (f - (n - 1) / 2) * 0.38, len = (18 + g * 80) * (f === 2 ? 1 : 0.82), pts: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8, a = ang + (f - 2) * 0.12 * u + s * 0.004 * u;
      pts.push([x + Math.cos(a) * len * u + (f - 2) * u * u * 10, y + Math.sin(a) * len * u + u * u * len * 0.12 * Math.abs(f - 2)]);
    }
    d.line(pts, seed + f * 20);
    const cnt = Math.floor(((g * 12) / n) * 2.4);
    for (let k = 1; k <= Math.min(cnt, 7); k++) {
      const p = pts[k], q = pts[Math.min(8, k + 1)], a = Math.atan2(q[1] - p[1], q[0] - p[0]), l = 7 * (1 - k / 9);
      d.line([[p[0], p[1]], [p[0] + Math.cos(a - 1) * l, p[1] + Math.sin(a - 1) * l]], seed + f * 20 + k);
      d.line([[p[0], p[1]], [p[0] + Math.cos(a + 1) * l, p[1] + Math.sin(a + 1) * l]], seed + f * 20 + k + 9);
    }
  }
};

// ---------- hanging plants (y = basket rim; they grow down) ----------
const vine: PlantDraw = (d, x, y, g, s, seed) => {
  for (let k = 0; k < 3; k++) {
    const len = (8 + g * 130) * (0.7 + hash(seed + k) * 0.4), sx = x + (k - 1) * 16, pts: Pt[] = [], n = 14;
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push([sx + (k - 1) * u * 10 + Math.sin(u * 3 + seed + k) * 5 + s * 1.6 * u * u, y + 8 + len * u]); }
    d.line(pts, seed + k * 40);
    for (let i = 2; i <= n; i += 2) {
      const p = pts[i], side = (i / 2) % 2 ? 1 : -1;
      d.leaf(p[0], p[1], Math.PI / 2 + side * 1.1, 9 * clamp(len / 40), seed + k * 40 + i, 0.55);
    }
  }
};

const pearls: PlantDraw = (d, x, y, g, s, seed) => {
  for (let k = 0; k < 4; k++) {
    const len = (6 + g * 140) * (0.6 + hash(seed + k) * 0.5), sx = x + (k - 1.5) * 12;
    for (let dd = 6; dd < len; dd += 8) {
      const u = dd / 150;
      d.shape(d.loopPts(sx + Math.sin(u * 4 + k) * 4 + s * 1.4 * u * u, y + 6 + dd, 3, 3, seed + k * 50 + dd, 9), seed + k * 50 + dd, 'leaf');
    }
  }
};

const spider: PlantDraw = (d, x, y, g, s, seed) => {
  // grassy arching blades, then runners with small baby plants
  for (let k = 0; k < 7; k++) {
    const side = k - 3, ang = -Math.PI / 2 + side * 0.42 + s * 0.01, len = (10 + g * 34) * (1 - Math.abs(side) * 0.1);
    d.leaf(x + side * 3, y + 2, ang, len, seed + k * 7, 0.16);
  }
  const r = part(g, 0.45, 1);
  if (r <= 0) return;
  for (const side of [-1, 1]) {
    const len = r * 110, ex = x + side * 34 + s * 1.5, ey = y + 12 + len;
    d.line([[x + side * 20, y + 4], [x + side * 32, y + 14], [x + side * 34 + s * 0.5, y + 12 + len * 0.5], [ex, ey]], seed + side * 31);
    const b = clamp(r * 1.6) * 14;
    for (let k = 0; k < 5; k++) d.leaf(ex, ey, -Math.PI / 2 + (k - 2) * 0.55, b * (k === 2 ? 1 : 0.8), seed + side * 31 + k, 0.18);
  }
};

/** `leaves` is how many leaves a plant gains from seed to full size (for the tally). */
export const PLANTS = {
  sprout: { draw: sprout, leaves: 10, hanging: false },
  cactus: { draw: cactus, leaves: 6, hanging: false },
  tulip: { draw: tulip, leaves: 4, hanging: false },
  fern: { draw: fern, leaves: 12, hanging: false },
  vine: { draw: vine, leaves: 14, hanging: true },
  pearls: { draw: pearls, leaves: 12, hanging: true },
  spider: { draw: spider, leaves: 10, hanging: true },
} satisfies Record<string, PlantKind>;

export type PlantName = keyof typeof PLANTS;
