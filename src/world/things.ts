/**
 * Pencil drawings of everything along the path. Pure functions of their
 * arguments: no state, nothing random. The shapes match the iOS app.
 *
 * Each drawing stands on (x, y). `sw` is the sideways sway of its top in local
 * units. Animals face the path: on the left side they look right.
 */
import { Probe, type Pen, type Pt, type Warp } from '../sketch/pen';
import { hash } from '../sketch/math';
import type { Kind, Side } from './layout';

/** Where the apples hang, relative to the canopy's centre. They drop in this order. */
export const APPLES: Pt[] = [[-11, 3], [10, 7], [3, -9], [-3, 12]];
export const CANOPY = -52;

/** Any piece of scenery. `dropped` is how many apples an apple tree has already lost. */
export function thing(p: Pen, kind: Kind, x: number, y: number, s: number, sw: number, seed: number, dropped = 0) {
  p.place(x, y, s);
  switch (kind) {
    case 'tree': tree(p, sw, seed); break;
    case 'apple': tree(p, sw, seed); apples(p, sw, seed, dropped); break;
    case 'pine': pine(p, sw, seed); break;
    case 'bush': bush(p, sw, seed); break;
    case 'mushroom': mushrooms(p, seed); break;
    case 'grass': grass(p, sw, seed); break;
    case 'flower': flower(p, sw, seed); break;
    case 'rock': rock(p, seed); break;
  }
}

/** Two trunk lines, a big round canopy and two leafy scribbles in it. */
function tree(p: Pen, sw: number, seed: number) {
  p.line([[-3, 0], [-2.5, -16], [-2, -32]], seed);
  p.line([[3, 0], [2.5, -16], [2, -32]], seed + 3);
  p.loop(sw, CANOPY, 24, 22, seed, { solid: true });
  p.loop(sw - 7, CANOPY + 3, 6, 5, seed + 9, { turns: 0.8, bump: 0.2 });
  p.loop(sw + 8, CANOPY - 6, 5, 4, seed + 11, { turns: 0.8, bump: 0.2 });
}

function apples(p: Pen, sw: number, seed: number, dropped: number) {
  for (let i = dropped; i < APPLES.length; i++) apple(p, sw + APPLES[i][0], CANOPY + APPLES[i][1], seed + 20 + i);
}

/** One apple at (u, v) in the current placement. Filled, so it stays readable among the leaf scribbles. */
export function apple(p: Pen, u: number, v: number, seed: number) {
  p.dot(u, v, 3);
  p.line([[u, v - 3], [u + 1, v - 5]], seed + 1);
}

/** Three zigzag tiers on a short trunk, the top swaying most. */
function pine(p: Pen, sw: number, seed: number) {
  p.line([[0, 0], [0, -12]], seed);
  const tiers = 3, left: Pt[] = [], right: Pt[] = [];
  for (let i = 0; i < tiers; i++) {
    const w = 22 - i * 5, base = -12 - i * 18, k = (sw * (i + 1)) / tiers;
    left.push([-w + k, base], [-w * 0.35 + k, base - 14]);
    right.unshift([w * 0.35 + k, base - 14], [w + k, base]);
  }
  p.outline([...left, [sw, -12 - tiers * 18 - 6], ...right], seed + 5);
}

/** A low dome with a bumpy top and a flat base. */
function bush(p: Pen, sw: number, seed: number) {
  const pts: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI + (i / 40) * Math.PI, r = 20 * (1 + 0.18 * Math.abs(Math.sin(a * 4 + seed)));
    pts.push([Math.cos(a) * r * 1.3 + sw * 0.3 * (1 + Math.sin(a)), Math.sin(a) * r]);
  }
  p.outline(pts, seed);
}

/** A big mushroom and a small one, with spots on the big cap. */
function mushrooms(p: Pen, seed: number) {
  const one = (cx: number, h: number, r: number, k: number) => {
    p.line([[cx - r * 0.3, 0], [cx - r * 0.25, -h]], k);
    p.line([[cx + r * 0.3, 0], [cx + r * 0.25, -h]], k + 1);
    const cap: Pt[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI + (i / 12) * Math.PI;
      cap.push([cx + Math.cos(a) * r, -h + Math.sin(a) * r * 0.85]);
    }
    p.outline(cap, k + 2);
  };
  one(0, 9, 9, seed);
  one(14, 5, 5, seed + 5);
  p.dot(-3.5, -12.5, 1.1);
  p.dot(3, -14.5, 1.1);
}

function grass(p: Pen, sw: number, seed: number) {
  for (let i = -1; i <= 1; i++) {
    const h = 12 + hash(seed, i) * 8, tip = sw * 1.4 + i * 5;
    p.line([[i * 4, 0], [i * 4 + tip * 0.4, -h * 0.55], [i * 4 + tip, -h]], seed + i * 3);
  }
}

function flower(p: Pen, sw: number, seed: number) {
  const hx = sw * 1.2, hy = -26;
  p.line([[0, 0], [sw * 0.3 + 2, -12], [hx, hy]], seed);
  p.line([[1, -8], [8, -13], [2, -11]], seed + 2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + hash(seed) * 6;
    p.loop(hx + Math.cos(a) * 5, hy + Math.sin(a) * 5, 3.2, 3.2, seed + i * 4, { turns: 1, bump: 0.05 });
  }
}

function rock(p: Pen, seed: number) {
  p.loop(0, -5, 9, 6, seed, { turns: 1.05, bump: 0.12, solid: true });
}

/**
 * A tree or bush that has had enough. Most just grow two little legs and walk
 * off. One that `roll`s first squishes down into an almost round ball, no wider than it was, rolls off toward `dir` (pushed off fast, slowing
 * to a stop, one turn in a bit over half its circumference), springs back into shape
 * with a rubbery wobble, then grows two little legs and walks off. With Reduce
 * Motion it just walks off. `t` is ms since it set off; x is where leftBy()
 * says it is by now.
 */
const BALL_MS = 220, ROLL_MS = 600, BACK_MS = 180, WALK_AT = BALL_MS + ROLL_MS + BACK_MS;
/** How round the ball gets (1 = a circle); how far its one turn carries it, as a share of its circumference; how fast it walks after, in px per ms. */
const ROUND = 0.6, RANGE = 0.55, WALK = 0.22;
/** Height and half-width of each kind that can leave, for rounding it into a ball. */
const TALL: Partial<Record<Kind, number>> = { tree: 74, apple: 74, pine: 72, bush: 26 };
const HALF_WIDE: Partial<Record<Kind, number>> = { tree: 24, apple: 24, pine: 22, bush: 31 };
const ease = (u: number) => u * u * (3 - 2 * u);
/** The ball's radius: never wider than the thing is, so it squishes down rather than puffing out. */
const ballR = (kind: Kind, s: number) => {
  const rx = HALF_WIDE[kind] ?? 20, ry = (TALL[kind] ?? 40) / 2;
  return Math.min(rx, (rx + ry) / 2) * s;
};

/** How far below its middle a drawing reaches, warped round its middle as given, or standing. */
function reachDown(kind: Kind, x: number, s: number, sw: number, seed: number, dropped: number, h: number, w: Warp | null) {
  const probe = new Probe();
  probe.warp(w);
  thing(probe, kind, x, h / 2, s, sw, seed, dropped);
  return probe.lowest - (w ? 0 : h / 2);
}

/** How far a leaving tree or bush has gone, t ms after setting off, in px. */
export function leftBy(t: number, s: number, still: boolean, kind: Kind = 'tree', roll = false) {
  if (still || !roll) return t * WALK;
  const dist = 2 * Math.PI * ballR(kind, s) * RANGE;
  if (t < BALL_MS) return 0;
  if (t < BALL_MS + ROLL_MS) return dist * rolled(t);
  return dist + Math.max(0, t - WALK_AT) * WALK;
}

/** How far through its roll it is, 0 to 1: pushed off, then slowed to a stop by steady friction (2u - u²). */
const rolled = (t: number) => {
  const u = Math.min(1, Math.max(0, (t - BALL_MS) / ROLL_MS));
  return 2 * u - u * u;
};

export function leaving(p: Pen, kind: Kind, x: number, y: number, s: number, sw: number, seed: number,
  t: number, dropped: number, still: boolean, dir: Side, roll = false) {
  const rolls = roll && !still;
  if (rolls && t < WALK_AT) {
    const h = (TALL[kind] ?? 40) * s, r = ballR(kind, s);
    let k: number, rot = 0, bend = 0;
    if (t < BALL_MS) {
      k = ROUND * ease(t / BALL_MS);
    } else if (t < BALL_MS + ROLL_MS) {
      // one full turn, on the same slowing curve as the distance
      k = ROUND;
      rot = dir * 2 * Math.PI * rolled(t);
    } else {
      // springing back, overshooting a little like rubber
      const u = (t - BALL_MS - ROLL_MS) / BACK_MS;
      k = ROUND * (1 - ease(u));
      bend = (Math.sin(u * Math.PI * 2) * 0.18 * (1 - u)) / s;
    }
    // rest its lowest point on the ground, found by a dry run of the drawing: a lumpy ball bobs a
    // little as it rolls, like a real one, and never sinks in or floats
    const warp = { x, y: 0, round: k, rx: (HALF_WIDE[kind] ?? 20) * s, ry: h / 2, r, rot, bend };
    const mid = y - (reachDown(kind, x, s, sw, seed, dropped, h, warp) - reachDown(kind, x, s, sw, seed, dropped, h, null));
    p.warp({ ...warp, y: mid });
    thing(p, kind, x, mid + h / 2, s, sw, seed, dropped);
    p.warp(null);
    return;
  }
  // after a roll the legs come out quickly; otherwise it sets off on them straight away
  const w = rolls ? t - WALK_AT : t, grow = rolls ? Math.min(1, w / 120) : 1;
  const hop = still ? 0 : Math.abs(Math.sin(w * 0.018)) * 5, lift = (7 * s + hop) * grow;
  const step = still ? 0 : Math.sin(w * 0.025) * 4 * grow, gap = kind === 'bush' ? 9 : 4;
  p.place(x, y, s);
  if (lift > 0.5) {
    p.line([[-gap, -lift / s], [-gap + step, 0]], seed + 40);
    p.line([[gap, -lift / s], [gap - step, 0]], seed + 41);
  }
  thing(p, kind, x, y - lift, s, sw, seed, dropped);
}

// ---------- by the pond ----------

/** A clump of cattails standing at (x, y). */
export function reeds(p: Pen, x: number, y: number, sw: number, seed: number) {
  p.place(x, y);
  for (let i = -1; i <= 1; i++) {
    const h = 20 + hash(seed, i) * 7, bx = i * 4, tx = bx + sw * 1.2 + i * 2.5;
    p.line([[bx, 0], [(bx + tx) / 2, -h * 0.5], [tx, -h]], seed + i * 3);
    if (i) p.loop(tx, -h - 3, 1.7, 3.6, seed + i * 5, { turns: 1.05, bump: 0.02 });
  }
}

export type DuckPose = 'swim' | 'rest' | 'doze' | 'walk' | 'fly';

/**
 * A duck seen from the side, facing `dir`. A swimming duck has its waterline
 * at y and only its top half shows; a resting one sits on the ground at y; a
 * dozing one rests with its eyes shut. A walking one stands on two legs on the
 * ground at y, and a flying one has its wing out, centred on y. Small ones
 * (ducklings) have no wing mark.
 *
 * `move` is how far through its motion the duck is: for a swimming, resting or
 * dozing duck a tail wag from -1 to 1, for a walking one its stride, for a
 * flying one its wingbeat (both -1 to 1).
 */
export function duck(p: Pen, x: number, y: number, dir: Side, s: number, seed: number, pose: DuckPose, move = 0) {
  const swim = pose === 'swim', walk = pose === 'walk', fly = pose === 'fly';
  const c = swim ? 0 : walk ? -11 : fly ? 0 : -7, wag = walk || fly ? 0 : move * 3;
  p.place(x, y, dir * s, s);
  if (walk) {
    p.line([[-3, c + 6], [-3 + move * 3.5, 0], [0 + move * 3.5, 0]], seed + 14);
    p.line([[3, c + 6], [3 - move * 3.5, 0], [6 - move * 3.5, 0]], seed + 15);
  }
  if (swim) {
    const back: Pt[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI + (i / 16) * Math.PI;
      back.push([Math.cos(a) * 11, Math.sin(a) * 7]);
    }
    p.line(back, seed);
    p.line([[-18, 1], [-12, 0.3], [0, 0.6], [12, 0.3], [17, 1]], seed + 2);
  } else {
    p.loop(0, c, 11, 7, seed, { turns: 1.05, bump: 0.03, solid: true });
  }
  p.line([[-11, c], [-14.5, c - 5.5 + wag], [-9, c - 4.2 + wag * 0.5]], seed + 4);
  p.loop(8, c - 9.5, 4.4, 4.2, seed + 6, { turns: 1.05, bump: 0.03, solid: true });
  p.line([[12, c - 10.5], [17, c - 9.8], [16.6, c - 8.2], [12, c - 8]], seed + 8);
  if (pose === 'doze') p.line([[8.6, c - 10.6], [10.6, c - 10.2]], seed + 10);
  else p.dot(9.6, c - 10.8, 0.9);
  // the wing: out and beating in flight, otherwise folded against the body
  if (fly) {
    const up = 0.55 + 0.45 * move;
    p.line([[4, c - 5], [-2, c - 7 - 8 * up], [-11, c - 6 - 15 * up]], seed + 12);
  }
  else if (s > 0.75) p.line([[-6, c - 3.5], [-1, c - 5], [4, c - 3]], seed + 12);
}

// ---------- cats ----------

const CAT = 1.15;

/**
 * A cat sitting by the path, looking at it. It blinks now and then and swishes
 * its tail. `excite` (0..1, after a tap) turns the slow swish into a quick wiggle.
 */
export function cat(p: Pen, x: number, y: number, side: Side, clock: number, seed: number, still: boolean, excite = 0) {
  p.place(x, y, side < 0 ? CAT : -CAT, CAT);
  p.loop(0, -13, 14, 13, seed, { turns: 1.05, bump: 0.04, solid: true });
  p.loop(10, -30, 9, 8.5, seed + 4, { turns: 1.05, bump: 0.03, solid: true });
  p.line([[4, -36], [5, -46], [10, -38.5]], seed + 8);
  p.line([[12, -38.5], [17, -45], [17.5, -34]], seed + 9);
  if ((clock + seed * 997) % 4200 < 160) {
    p.line([[9, -31], [11, -31]], seed + 12);
    p.line([[14, -31], [16, -31]], seed + 13);
  } else {
    p.dot(10, -31, 1.1);
    p.dot(15, -31, 1.1);
  }
  p.line([[6, -1], [9, 0], [12, -1]], seed + 14);
  const swish = still ? 0 : Math.sin(clock * 0.0016 + seed) * 8 * (1 - excite) + Math.sin(clock * 0.014) * 10 * excite;
  p.line([[-13, -6], [-22, -8], [-26 + swish * 0.3, -18], [-22 + swish, -28]], seed + 16);
}

/** A cat that lay down for a nap: eyes shut, purring, its back rising and falling. */
export function lyingCat(p: Pen, x: number, y: number, side: Side, clock: number, seed: number, still: boolean) {
  const breathe = still ? 1 : 1 + 0.05 * Math.sin(clock * 0.004);
  p.place(x, y, side < 0 ? CAT : -CAT, CAT);
  p.loop(0, -7 * breathe, 19, 7.5 * breathe, seed, { turns: 1.05, bump: 0.03, solid: true });
  p.loop(16, -14, 8.5, 8, seed + 4, { turns: 1.05, bump: 0.03, solid: true });
  p.line([[10, -19], [11, -28], [15, -21]], seed + 8);
  p.line([[17, -21.5], [22, -28], [23, -17]], seed + 9);
  p.line([[12.5, -14], [14, -12.8], [15.5, -14]], seed + 12);
  p.line([[17.5, -14], [19, -12.8], [20.5, -14]], seed + 13);
  p.line([[-17, -5], [-22, 0], [-12, 2], [2, 1.5]], seed + 16);
  // purr: two short squiggles over the back that drift slowly up and down with the breathing
  const v = still ? 0 : Math.sin(clock * 0.004) * 1.2;
  p.line([[-9, -19 - v], [-7, -21 - v], [-5, -19 - v], [-3, -21 - v]], seed + 18);
  p.line([[-7, -24 - v], [-5, -26 - v], [-3, -24 - v], [-1, -26 - v]], seed + 19);
}

/** A cat seen from the side, walking (or running) toward `dir`. `t` is ms since it set off. */
export function walkingCat(p: Pen, x: number, y: number, dir: Side, t: number, seed: number, run: boolean, still: boolean) {
  const pace = run ? 0.03 : 0.012, bob = run && !still ? -Math.abs(Math.sin(t * pace)) * 2.5 : 0;
  p.place(x, y + bob * CAT, dir * CAT, CAT);
  [-10, -5, 7, 12].forEach((u, i) => {
    const swing = Math.sin(t * pace + (i % 2) * Math.PI) * (run ? 6 : 3.5);
    p.line([[u, -9], [u + swing, -bob]], seed + 30 + i);
  });
  p.loop(0, -15, 16, 8, seed, { turns: 1.05, bump: 0.03, solid: true });
  p.loop(17, -25, 7.5, 7, seed + 4, { turns: 1.05, bump: 0.03, solid: true });
  p.line([[13, -30], [14, -37], [18, -31]], seed + 8);
  p.line([[19, -31.5], [22, -37], [23, -28]], seed + 9);
  p.dot(20, -26, 1.1);
  const flick = Math.sin(t * pace * 0.5) * 3;
  p.line(run
    ? [[-15, -17], [-25, -20 + flick * 0.3], [-33, -19 + flick * 0.6]]
    : [[-15, -17], [-23, -27], [-20 + flick, -36]], seed + 16);
}

// ---------- birds (ambience only, never counted) ----------

/** A bird in flight seen from below: two wings meeting at the body. `flap` is -1 (up) to 1 (down). */
export function bird(p: Pen, x: number, y: number, flap: number, seed: number) {
  const f = flap * 3.5;
  p.place(x, y);
  p.line([[-11, -2 + f], [-5, -4.5], [0, 0], [5, -4.5], [11, -2 + f]], seed);
}

/** A plump bird seen from the side, flying toward `dir`. `flap` is -1 (wing up) to 1 (wing down). */
export function plumpBird(p: Pen, x: number, y: number, dir: Side, flap: number, seed: number) {
  p.place(x, y, dir * 1.4, 1.4);
  p.loop(0, 0, 10, 6, seed, { turns: 1.05, bump: 0.04, solid: true });
  p.loop(10.5, -4.5, 4.5, 4.2, seed + 3, { turns: 1.05, bump: 0.03, solid: true });
  p.line([[14.5, -6], [19, -4.5], [14.5, -3]], seed + 6);
  p.dot(12, -5.5, 0.9);
  p.line([[-9, -2.5], [-18, -3.5], [-17, 0.5], [-9, 1.5]], seed + 8);
  p.line([
    [3, -4.5], [2.5, -5 + 6 * flap], [0, -6 + 11 * flap], [-4, -5 + 15 * flap],
    [-10, -4 + 17 * flap], [-7, -4 + 11 * flap], [-6, -4 + 5 * flap], [-5, -3],
  ], seed + 10);
}
