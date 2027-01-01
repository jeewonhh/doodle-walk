/**
 * Where everything stands. Pure and deterministic: the same stretch of path,
 * asked for twice, always comes back the same, so nothing pops while scrolling.
 *
 * World y grows in the walking direction. Walking forward scrolls it up the
 * screen, like a feed.
 */
import { hash } from '../sketch/math';

export type Side = -1 | 1;
export type Lane = 0 | 1;
export type Kind = 'tree' | 'apple' | 'pine' | 'bush' | 'mushroom' | 'grass' | 'flower' | 'rock';

/** px per metre of walk. */
export const M = 40;

/** Centre of the path at world y on a screen W px wide. */
export function centre(y: number, W: number) {
  return W / 2 + Math.sin(y * 0.0035) * W * 0.1 + Math.sin(y * 0.0011 + 1) * W * 0.05;
}

/** Half the path's width. */
export const halfWidth = (W: number) => Math.min(56, W * 0.12);

// ---------- cats: the predictable reward ----------

/** A cat sits by the path every 1100 px (27.5 m), alternating sides. The first is in view at the start. */
export const CAT_EVERY = 1100;

export const catY = (k: number) => k * CAT_EVERY - 400;
export const catSide = (k: number): Side => (k % 2 ? -1 : 1);
export const catX = (k: number, W: number) => centre(catY(k), W) + catSide(k) * (halfWidth(W) + 32);

/** How many cats sit at or before world y. */
export const catsUpTo = (y: number) => Math.max(0, Math.floor((y + 400) / CAT_EVERY));

/** Cats whose spot is between world y0 and y1. */
export function catsBetween(y0: number, y1: number): number[] {
  const ks: number[] = [];
  for (let k = Math.max(1, catsUpTo(y0)); catY(k) <= y1; k++) if (catY(k) >= y0) ks.push(k);
  return ks;
}

/** What a sitting cat covers around its spot, tail and ears included: [left, right, top, bottom]. */
export const CAT_BOX = [-34, 34, -56, 8] as const;

// ---------- ponds: rare, and never near a cat ----------

/** Pond centres: every 12 cats (about 330 m), halfway between two cats. */
export const POND_FIRST = 5.5 * CAT_EVERY - 400;
export const POND_EVERY = 12 * CAT_EVERY;

export interface Pond { j: number; y: number; side: Side; cx: number; rx: number; ry: number }

/** Pond j, on the roomier side of the path, as big as fits up to a limit. */
export function pond(j: number, W: number): Pond {
  const y = POND_FIRST + j * POND_EVERY, hw = halfWidth(W) * 1.06;
  const side: Side = centre(y, W) > W / 2 ? -1 : 1;
  // the path's closest point over the pond's height, ducks on the bank included
  let edge = -side * Infinity;
  for (let dy = -50; dy <= 30; dy += 10) {
    const e = centre(y + dy, W) + side * hw;
    edge = side < 0 ? Math.min(edge, e) : Math.max(edge, e);
  }
  edge += side * 14;
  const rx = Math.min(58, (side < 0 ? edge - 10 : W - 10 - edge) / 2);
  return { j, y, side, cx: edge + side * rx, rx, ry: rx * 0.55 };
}

export function pondsBetween(y0: number, y1: number, W: number): Pond[] {
  const out: Pond[] = [];
  for (let j = Math.max(0, Math.floor((y0 - POND_FIRST) / POND_EVERY)); POND_FIRST + j * POND_EVERY <= y1; j++) {
    const p = pond(j, W);
    if (p.y >= y0) out.push(p);
  }
  return out;
}

// ---------- scenery ----------

export interface Spot {
  /** Stable id, used to remember taps and to offset each thing's sway. */
  id: number;
  kind: Kind;
  x: number;
  /** World y of its base. */
  y: number;
  /** Size; only big things vary. */
  s: number;
  side: Side;
  lane: Lane;
}

/** Each kind's box at size 1, standing at (0, 0): left and right edges, and height. */
export const SIZE: Record<Kind, { l: number; r: number; h: number }> = {
  tree: { l: -26, r: 26, h: 76 },
  apple: { l: -26, r: 26, h: 76 },
  pine: { l: -22, r: 22, h: 72 },
  bush: { l: -31, r: 31, h: 24 },
  mushroom: { l: -10, r: 20, h: 18 },
  grass: { l: -10, r: 10, h: 20 },
  flower: { l: -9, r: 10, h: 34 },
  rock: { l: -10, r: 10, h: 12 },
};

export const BIG: ReadonlySet<Kind> = new Set(['tree', 'apple', 'pine', 'bush']);

/** The lane next to the path: anything. */
const NEAR: Kind[] = ['tree', 'apple', 'pine', 'pine', 'bush', 'mushroom', 'grass', 'grass', 'flower', 'rock'];
/** The lane out toward the screen edge: trees only, sometimes half off screen, so the path runs through a forest. */
const FAR: Kind[] = ['tree', 'tree', 'apple', 'pine', 'pine', 'pine'];

/** One row of scenery per this many px, with at most one thing per side and lane. */
export const ROW = 52;

/** What a row would have on one side and lane, before crowding is checked. */
function planned(row: number, side: Side, lane: Lane, W: number): Spot | null {
  const h = (n: number) => hash(row, side, lane, n);
  if (h(0) < (lane ? 0.08 : 0.15)) return null;
  const y = row * ROW + h(1) * 24;
  const edge = centre(y, W) + side * (halfWidth(W) + 16);
  const room = side < 0 ? edge - 16 : W - 16 - edge;
  if (room < 20) return null;
  const kinds = lane ? FAR : NEAR, kind = kinds[Math.floor(h(2) * kinds.length)];
  const big = BIG.has(kind), r = h(3);
  const frac = lane ? 0.65 + r * 0.45 : big ? 0.3 + r * 0.4 : r * 0.7;
  return {
    id: (row * 2 + (side > 0 ? 1 : 0)) * 2 + lane,
    kind, x: edge + side * room * frac, y, s: big ? 0.8 + h(4) * 0.5 : 1, side, lane,
  };
}

type Box = { l: number; r: number; t: number; b: number };

export function boxOf(p: Spot): Box {
  const { l, r, h } = SIZE[p.kind];
  return { l: p.x + l * p.s, r: p.x + r * p.s, t: p.y - h * p.s, b: p.y };
}

/** How much two boxes overlap, as a share of the smaller one. */
function overlap(a: Box, b: Box) {
  const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.min((a.r - a.l) * (a.b - a.t), (b.r - b.l) * (b.b - b.t));
}

/**
 * Rows further down are drawn in front. A thing is left out if one in front
 * (or, for the far lane, the near one beside it) would mostly hide it, if it
 * would touch two of them (a pile), or if it would stand on a cat or in a pond.
 * A light overlap is fine and looks natural.
 */
function kept(row: number, side: Side, lane: Lane, W: number): Spot | null {
  const p = planned(row, side, lane, W);
  if (!p) return null;
  const box = boxOf(p);
  const front = [planned(row + 1, side, 0, W), planned(row + 1, side, 1, W), planned(row + 2, side, 0, W), planned(row + 2, side, 1, W)];
  if (lane) front.push(planned(row, side, 0, W));
  let touching = 0;
  for (const f of front) {
    const o = f ? overlap(box, boxOf(f)) : 0;
    if (o > 0.4) return null;
    if (o > 0) touching++;
  }
  if (touching >= 2) return null;

  const j = Math.round((p.y - POND_FIRST) / POND_EVERY);
  if (j >= 0) {
    const pd = pond(j, W);
    if (side === pd.side && box.r > pd.cx - pd.rx - 6 && box.l < pd.cx + pd.rx + 6
      && p.y > pd.y - pd.ry - 32 && box.t < pd.y + pd.ry + 6) return null;
  }

  const k = Math.round((p.y + 400) / CAT_EVERY), dy = p.y - catY(k);
  if (k >= 1 && side === catSide(k) && dy > -60 && dy < 100) return null;
  return p;
}

/** Scenery whose base is between world y0 and y1. */
export function spotsBetween(y0: number, y1: number, W: number): Spot[] {
  const out: Spot[] = [];
  for (let row = Math.floor(y0 / ROW) - 1; row * ROW <= y1; row++) {
    for (const side of [-1, 1] as const) {
      for (const lane of [0, 1] as const) {
        const p = kept(row, side, lane, W);
        if (p && p.y >= y0 && p.y <= y1) out.push(p);
      }
    }
  }
  return out;
}
