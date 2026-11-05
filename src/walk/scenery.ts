/**
 * Things along the path, ported 1:1 from prototypes/doodle-walk.html.
 * Each is drawn standing on (x, y) at scale `s`, swayed sideways by `sw` dp.
 */
import { Doodle, Pt, hash } from '../draw/doodle';

export type Scenery = (d: Doodle, x: number, y: number, s: number, sw: number, seed: number) => void;

export const tree: Scenery = (d, x, y, s, sw, seed) => {
  const top = d.sketchy ? 32 : 30.5;
  d.line([[x - 3 * s, y], [x - 2.5 * s, y - 16 * s], [x - 2 * s, y - top * s]], seed);
  d.line([[x + 3 * s, y], [x + 2.5 * s, y - 16 * s], [x + 2 * s, y - top * s]], seed + 3);
  const cx = x + sw, cy = y - 52 * s;
  d.loop(cx, cy, 24 * s, 22 * s, seed);
  if (!d.sketchy) return;
  d.loop(cx - 7 * s, cy + 3 * s, 6 * s, 5 * s, seed + 9, 0.8, 0.2);
  d.loop(cx + 8 * s, cy - 6 * s, 5 * s, 4 * s, seed + 11, 0.8, 0.2);
};

/** Apple spots in a canopy, in canopy units from its centre. They drop in this order. */
export const APPLES: Pt[] = [[-11, 3], [10, 7], [3, -9], [-3, 12]];
export const APPLE_R = 3;

/** A tree with apples. `dropped` apples are gone from the canopy, in APPLES order. */
export const appleTree = (d: Doodle, x: number, y: number, s: number, sw: number, seed: number, dropped = 0) => {
  tree(d, x, y, s, sw, seed);
  const cx = x + sw, cy = y - 52 * s;
  for (let i = dropped; i < APPLES.length; i++) apple(d, cx + APPLES[i][0] * s, cy + APPLES[i][1] * s, s, seed + 20 + i);
};

export function apple(d: Doodle, x: number, y: number, s: number, seed: number) {
  // filled, so apples stay readable among the sketchy style's leaf scribbles
  d.pen.dot(x, y, APPLE_R * s);
  d.line([[x, y - APPLE_R * s], [x + 1, y - (APPLE_R + 2) * s]], seed + 1);
}

export const pine: Scenery = (d, x, y, s, sw, seed) => {
  d.line([[x, y], [x, y - 12 * s]], seed);
  const pts: Pt[] = [], tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const w = (22 - i * 5) * s, base = y - 12 * s - i * 18 * s, k = sw * (i + 1) / tiers;
    pts.push([x - w + k, base], [x - w * 0.35 + k, base - 14 * s]);
  }
  pts.push([x + sw, y - 12 * s - tiers * 18 * s - 6 * s]);
  for (let i = tiers - 1; i >= 0; i--) {
    const w = (22 - i * 5) * s, base = y - 12 * s - i * 18 * s, k = sw * (i + 1) / tiers;
    pts.push([x + w * 0.35 + k, base - 14 * s], [x + w + k, base]);
  }
  pts.push([x - 22 * s + sw / tiers, y - 12 * s]);
  d.line(pts, seed + 5);
};

export const bush: Scenery = (d, x, y, s, sw, seed) => {
  const pts: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI + (i / 40) * Math.PI;
    const r = 20 * s * (1 + 0.18 * Math.abs(Math.sin(a * 4 + seed)));
    pts.push([x + Math.cos(a) * r * 1.3 + sw * 0.3 * (1 + Math.sin(a)), y + Math.sin(a) * r]);
  }
  pts.push(pts[0]);
  d.line(pts, seed);
};

export const grass: Scenery = (d, x, y, s, sw, seed) => {
  for (let i = -1; i <= 1; i++) {
    const h = (12 + hash(seed + i) * 8) * s, tip = sw * 1.4 + i * 5 * s;
    d.line([[x + i * 4 * s, y], [x + i * 4 * s + tip * 0.4, y - h * 0.55], [x + i * 4 * s + tip, y - h]], seed + i * 3);
  }
};

export const flower: Scenery = (d, x, y, s, sw, seed) => {
  const tx = x + sw * 1.2, ty = y - 26 * s;
  d.line([[x, y], [x + sw * 0.3 + 2, y - 12 * s], [tx, ty]], seed);
  d.line([[x + 1, y - 8 * s], [x + 8 * s, y - 13 * s], [x + 2, y - 11 * s]], seed + 2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + hash(seed);
    d.loop(tx + Math.cos(a) * 5 * s, ty + Math.sin(a) * 5 * s, 3.2 * s, 3.2 * s, seed + i * 4, 1, 0.05);
  }
};

export const rock: Scenery = (d, x, y, s, _sw, seed) => d.loop(x, y - 5 * s, 9 * s, 6 * s, seed, 1.05, 0.12);

export const KINDS: Scenery[] = [tree, appleTree, pine, bush, grass, grass, flower, flower, rock];
export const isBig = (k: Scenery) => k === tree || k === appleTree || k === pine || k === bush;
/** Rough bounding box of an item standing at (0, 0) at scale s: [left, right, top] in dp. */
export function extent(k: Scenery, s: number): [number, number, number] {
  if (k === tree || k === appleTree) return [-26 * s, 26 * s, -76 * s];
  if (k === pine) return [-22 * s, 22 * s, -72 * s];
  if (k === bush) return [-31 * s, 31 * s, -24 * s];
  if (k === flower) return [-9, 10, -34];
  if (k === grass) return [-10, 10, -20];
  return [-10, 10, -12];
}

/** A bird in flight seen from below: two wings meeting at the body. `flap` is -1 (up) to 1 (down). */
export function bird(d: Doodle, x: number, y: number, flap: number, seed: number) {
  const f = flap * 3.5;
  d.line([[x - 11, y - 2 + f], [x - 5, y - 4.5], [x, y], [x + 5, y - 4.5], [x + 11, y - 2 + f]], seed);
}

/** A plump bird seen from the side, facing `dir` (1 = right). `flap` is -1 (wing up) to 1 (wing down). */
export function plumpBird(d: Doodle, x: number, y: number, dir: number, flap: number, seed: number) {
  const s = 1.4, f = dir * s;
  const T = (pts: Pt[]) => pts.map(([u, v]) => [x + u * f, y + v * s] as Pt);

  d.line(T(d.loopPts(0, 0, 10, 6, seed, 1.05, 0.04)), seed * 7);
  d.line(T(d.loopPts(10.5, -4.5, 4.5, 4.2, seed + 3, 1.05, 0.03)), seed * 7 + 40);
  d.line(T([[14.5, -6], [19, -4.5], [14.5, -3]]), seed + 6);
  const [ex, ey] = T([[12, -5.5]])[0];
  d.pen.dot(ex, ey, 0.9 * s);
  d.line(T([[-9, -2.5], [-18, -3.5], [-17, 0.5], [-9, 1.5]]), seed + 8);
  d.line(T([
    [3, -4.5], [2.5, -5 + 6 * flap], [0, -6 + 11 * flap], [-4, -5 + 15 * flap],
    [-10, -4 + 17 * flap], [-7, -4 + 11 * flap], [-6, -4 + 5 * flap], [-5, -3],
  ]), seed + 10);
}

/**
 * A sitting cat facing the path. `side` is -1 for left of the path, 1 for right.
 * `excite` (0..1) swaps the slow tail swish for a quick wiggle.
 */
export function cat(d: Doodle, x: number, y: number, side: number, t: number, seed: number, still: boolean, excite = 0) {
  const s = 1.15, f = side < 0 ? s : -s;
  const T = (pts: Pt[]) => pts.map(([u, v]) => [x + u * f, y + v * s] as Pt);
  const line = (pts: Pt[], k: number) => d.line(T(pts), k);
  const loop = (cx: number, cy: number, rx: number, ry: number, k: number, bump: number) =>
    d.line(T(d.loopPts(cx, cy, rx, ry, k, 1.05, bump)), k * 7);

  loop(0, -13, 14, 13, seed, 0.04);
  loop(10, -30, 9, 8.5, seed + 4, 0.03);
  line([[4, -36], [5, -46], [10, -38.5]], seed + 8);
  line([[12, -38.5], [17, -45], [17.5, -34]], seed + 9);
  if ((t + seed * 997) % 4200 < 160) {
    line([[9, -31], [11, -31]], seed + 12);
    line([[14, -31], [16, -31]], seed + 13);
  } else {
    for (const [ex, ey] of T([[10, -31], [15, -31]])) d.pen.dot(ex, ey, 1.1 * s);
  }
  line([[6, -1], [9, 0], [12, -1]], seed + 14);
  const sw = still ? 0 : Math.sin(t * 0.0016 + seed) * 8 * (1 - excite) + Math.sin(t * 0.014) * 10 * excite;
  line([[-13, -6], [-22, -8], [-26 + sw * 0.3, -18], [-22 + sw, -28]], seed + 16);
}

/** A cat seen from the side walking (or running) toward `dir` (1 = right). `t` is ms since it set off. */
export function walkingCat(d: Doodle, x: number, y: number, dir: number, t: number, seed: number, run: boolean) {
  const s = 1.15, f = dir * s, w = run ? 0.03 : 0.012;
  const bob = run ? -Math.abs(Math.sin(t * w)) * 2.5 : 0;
  const T = (pts: Pt[]) => pts.map(([u, v]) => [x + u * f, y + (v + bob) * s] as Pt);
  const line = (pts: Pt[], k: number) => d.line(T(pts), k);
  const loop = (cx: number, cy: number, rx: number, ry: number, k: number) =>
    d.line(T(d.loopPts(cx, cy, rx, ry, k, 1.05, 0.03)), k * 7);

  [-10, -5, 7, 12].forEach((u, i) => {
    const k = Math.sin(t * w + (i % 2) * Math.PI) * (run ? 6 : 3.5);
    line([[u, -9], [u + k, -bob]], seed + 30 + i);
  });
  loop(0, -15, 16, 8, seed);
  loop(17, -25, 7.5, 7, seed + 4);
  line([[13, -30], [14, -37], [18, -31]], seed + 8);
  line([[19, -31.5], [22, -37], [23, -28]], seed + 9);
  const [ex, ey] = T([[20, -26]])[0];
  d.pen.dot(ex, ey, 1.1 * s);
  const tw = Math.sin(t * w * 0.5) * 3;
  line(run ? [[-15, -17], [-25, -20 + tw * 0.3], [-33, -19 + tw * 0.6]] : [[-15, -17], [-23, -27], [-20 + tw, -36]], seed + 16);
}

/** A cat lying down by the path with its eyes shut, purring. Faces the path like `cat`. */
export function lyingCat(d: Doodle, x: number, y: number, side: number, t: number, seed: number, still: boolean) {
  const s = 1.15, f = side < 0 ? s : -s;
  const T = (pts: Pt[]) => pts.map(([u, v]) => [x + u * f, y + v * s] as Pt);
  const line = (pts: Pt[], k: number) => d.line(T(pts), k);
  const breathe = still ? 1 : 1 + 0.05 * Math.sin(t * 0.004);
  const loop = (cx: number, cy: number, rx: number, ry: number, k: number) =>
    d.line(T(d.loopPts(cx, cy, rx, ry, k, 1.05, 0.03)), k * 7);

  loop(0, -7 * breathe, 19, 7.5 * breathe, seed);
  loop(16, -14, 8.5, 8, seed + 4);
  line([[10, -19], [11, -28], [15, -21]], seed + 8);
  line([[17, -21.5], [22, -28], [23, -17]], seed + 9);
  line([[12.5, -14], [14, -12.8], [15.5, -14]], seed + 12);
  line([[17.5, -14], [19, -12.8], [20.5, -14]], seed + 13);
  line([[-17, -5], [-22, 0], [-12, 2], [2, 1.5]], seed + 16);
  // purr: two short squiggles over the back that drift slowly up and down with the breathing
  const v = still ? 0 : Math.sin(t * 0.004) * 1.2;
  line([[-9, -19 - v], [-7, -21 - v], [-5, -19 - v], [-3, -21 - v]], seed + 18);
  line([[-7, -24 - v], [-5, -26 - v], [-3, -24 - v], [-1, -26 - v]], seed + 19);
}
