/**
 * One walk: scrolling, the wind-down, taps, and drawing a frame into a Pen.
 * No DOM here, so it can be tested and reused.
 *
 * Taps always get the same responses, never random ones (no variable rewards):
 * - trees, bushes, grass and flowers rustle
 * - an apple tree drops one apple per tap from the APPLE_AT-th tap
 * - at LEAVE_AT taps a tree or bush walks off across the path on two little
 *   legs. Now and then (1 in ROLL_ODDS, by chance) it first squishes into a
 *   ball and rolls toward the path. The only chance reaction to a tap.
 * - a cat wiggles its tail, and at CAT_AT taps lies down, walks off or runs
 *   across the path, depending only on which cat of the walk it is
 * - a duck wiggles and wags its tail (a dozing one wakes for a moment), and at
 *   DUCK_AT taps a duck on the bank leaves: it flies up and away over the path,
 *   or waddles off the way it faces, depending only on which pond and which
 *   spot on the bank it is. Ducks in
 *   the water only ever wiggle.
 *
 * Now and then, halfway between two cats, there is a pond with ducks. Which
 * ducks are there is left to chance, fresh each walk: they are ambience, like
 * the birds, and never counted, so they are not a reward.
 */
import type { Pen, Pt } from '../sketch/pen';
import { clamp, hash, lerp } from '../sketch/math';
import {
  BIG, M, boxOf, catSide, catX, catY, catsBetween, catsUpTo, centre, halfWidth, pondsBetween, spotsBetween,
  type Kind, type Pond, type Side, type Spot,
} from './layout';
import { APPLES, CANOPY, apple, bird, cat, duck, leaving, leftBy, lyingCat, plumpBird, reeds, thing, walkingCat, type DuckPose } from './things';
import type { Session } from './session';

const APPLE_AT = 3, LEAVE_AT = 8, CAT_AT = 3, DUCK_AT = 3;
/** One tree in this many rolls off instead of just walking. */
export const ROLL_ODDS = 7;
/** Cat k does CAT_MOODS[k % 3]. */
const CAT_MOODS = ['lie', 'walk', 'run'] as const;
/** px per ms */
const CAT_WALK = 0.05, CAT_RUN = 0.2;
/** Gravity for falling apples, px per ms². */
const G = 0.0016;
/** Birds: ms of walking before the first crossing, between crossings, and for one crossing. */
const BIRDS_FIRST = 5000, BIRDS_EVERY = 20000, FLIGHT = 9000;
/** Cat and duck ids, kept clear of scenery ids and of each other. */
const CAT_ID = 1e9, DUCK_ID = 2e9;
/** Ducks leaving the bank: waddling and flying speeds in px per ms, and how fast they climb in flight. */
const WADDLE = 0.02, FLY = 0.12, CLIMB = 0.05;
/**
 * Who is at pond j on the walk with this seed, besides the one duck that always
 * swims: 0-3 ducklings following it, and 0-2 ducks on the bank, each dozing or
 * resting. Chance, but the same all walk long, so the drawing holds still.
 */
export function pondDucks(seed: number, j: number) {
  const h = (n: number) => hash(seed, j, n);
  const resting = Math.floor(h(2) * 3);
  return {
    ducklings: Math.floor(h(1) * 4),
    poses: BANK.slice(0, resting).map((_, i): DuckPose => (h(3 + i) < 0.5 ? 'doze' : 'rest')),
  };
}

/** Whether the tree with this id rolls off on the walk with this seed: 1 in ROLL_ODDS, by chance. */
export const rollsOff = (seed: number, id: number) => hash(seed, id, 77) < 1 / ROLL_ODDS;

/** A fresh seed for a walk's chance things. Only ever picked when a walk starts, never while drawing. */
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
/** Spots on the far bank: [across the pond, -1 (path end) to 1 (far end); facing, 1 = toward the far end]. */
const BANK: [number, Side][] = [[0.1, 1], [-0.6, -1]];
/** Swimming ducks go round the pond once every 26 s, in radians per ms. */
const SWIM = (2 * Math.PI) / 26000;
/** How bank duck i of pond j leaves. Fixed, like the cats' moods. */
const duckLeaves = (j: number, i: number) => ((j + i) % 2 ? 'fly' : 'waddle');

/** What has been done to one thing. Times are on the walk clock. */
interface Poke { taps: number; at: number; drops: number[]; leftAt?: number; dir: Side; rolls?: boolean }
interface Target { id: number; kind: Kind | 'cat' | 'duck'; cat: number; side: Side; l: number; r: number; t: number; b: number; leaves?: Side }
interface Drawable { y: number; paint(): void; target?: Target }

export class Walk {
  /** How far along the path, in px. */
  offset = 0;
  catsMet = 0;
  ended = false;

  /** Settings. */
  dusk = true;
  heavy = true;
  /** Reduce Motion: no sway, no tail swish, no birds. */
  still = false;

  private vel = 0;
  private holding = false;
  /** The current touch stopped a fling, so it isn't a tap on whatever was sliding past. */
  private coasting = false;
  /** ms of walking, for animations. Stops while paused. */
  private clock = 0;
  /** Sway phase, integrated because its speed slows toward dusk. */
  private phase = 0;
  private W = 390;
  private H = 800;
  private pokes = new Map<number, Poke>();
  private targets: Target[] = [];
  /** Ducks in flight this frame, drawn over everything else. */
  private aloft: (() => void)[] = [];

  /** `seed` decides the chance things of this walk (the ducks); a new walk gets a new one. */
  constructor(readonly session: Session, private seed = newSeed()) {}

  resize(W: number, H: number) { this.W = W; this.H = H; }

  get metres() { return Math.round(this.offset / M); }
  get duskLevel() { return this.session.dusk(this.dusk); }
  private get feel() { return this.session.feel(this.heavy); }

  // ---------- scrolling ----------

  grab() {
    if (this.ended) return;
    this.coasting = Math.abs(this.vel) > 0.05;
    this.holding = true;
    this.vel = 0;
  }

  /** Finger or mouse moved by dy px (positive = up = forward). */
  move(dy: number) {
    if (this.ended) return;
    this.offset = Math.max(0, this.offset + dy * this.feel.drag);
  }

  /** Let go while moving at v px/ms (positive = forward). */
  letGo(v: number) {
    this.holding = false;
    if (this.ended) return;
    const f = this.feel;
    this.vel = clamp(v * f.drag, -f.maxV, f.maxV);
  }

  /** A mouse wheel or trackpad scroll of dy px. Big jumps are capped like a fling would be. */
  wheel(dy: number) {
    if (this.ended) return;
    const f = this.feel, cap = f.maxV * 24;
    this.vel = 0;
    this.offset = Math.max(0, this.offset + clamp(dy, -cap, cap) * f.drag);
  }

  /** A keyboard step: a gentle push forward (1) or back (-1). */
  push(dir: 1 | -1) {
    if (this.ended) return;
    const f = this.feel;
    this.vel = clamp(this.vel + dir * f.maxV * 0.35, -f.maxV, f.maxV);
  }

  // ---------- time ----------

  /** Advance dt ms. Returns true on the frame the walk ends. */
  step(dt: number): boolean {
    this.clock += dt;
    if (this.ended) return false;
    this.session.advance(dt);
    this.phase += dt * lerp(0.0009, 0.0004, this.duskLevel);

    if (!this.holding && this.vel !== 0) {
      this.offset += this.vel * dt;
      this.vel *= this.feel.decay ** (dt / 16);
      if (Math.abs(this.vel) < 0.005) this.vel = 0;
      if (this.offset < 0) { this.offset = 0; this.vel = 0; }
    }

    // a cat counts as met once it has passed the top 15% of the screen
    this.catsMet = Math.max(this.catsMet, catsUpTo(this.offset + this.H * 0.15));

    if (this.session.over) {
      this.ended = true; this.vel = 0; this.holding = false;
      return true;
    }
    return false;
  }

  /** After the end: a fresh time limit on the same path. */
  moreTime() {
    this.session.restart();
    this.ended = false;
  }

  /** A new walk from the start of the path. */
  reset() {
    this.session.restart();
    this.ended = false;
    this.offset = 0; this.vel = 0; this.catsMet = 0; this.clock = 0;
    this.pokes.clear();
    this.seed = newSeed();
  }

  // ---------- taps ----------

  /** A tap at screen point (x, y). Goes to the frontmost thing drawn there last frame. */
  tap(x: number, y: number) {
    if (this.ended || this.coasting) return;
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      if (x < t.l || x > t.r || y < t.t || y > t.b) continue;
      let p = this.pokes.get(t.id);
      if (!p) this.pokes.set(t.id, (p = { taps: 0, at: -1e9, drops: [], dir: t.side }));
      if (p.leftAt !== undefined) return;
      p.taps++;
      p.at = this.clock;
      if (t.kind === 'duck') {
        if (t.leaves && p.taps >= DUCK_AT) { p.leftAt = this.clock; p.dir = t.leaves; }
      } else if (t.kind === 'cat') {
        if (p.taps >= CAT_AT) {
          p.leftAt = this.clock;
          p.dir = CAT_MOODS[t.cat % 3] === 'walk' ? t.side : (-t.side as Side);
        }
      } else {
        if (t.kind === 'apple' && p.taps >= APPLE_AT && p.drops.length < APPLES.length) p.drops.push(this.clock);
        if (BIG.has(t.kind) && p.taps >= LEAVE_AT) {
          p.leftAt = this.clock; p.dir = -t.side as Side; p.rolls = rollsOff(this.seed, t.id);
        }
      }
      return;
    }
  }

  /** Sideways shake of something just tapped, in px. */
  private rustle(p?: Poke) {
    if (!p || this.still) return 0;
    const t = this.clock - p.at;
    return t > 900 ? 0 : Math.sin(t * 0.04) * 6 * Math.exp(-t / 250);
  }

  /** A soft sway of a duck just tapped, from -1 to 1: it eases in, rocks about twice a second, and fades out. */
  private wiggle(p?: Poke) {
    if (!p || this.still) return 0;
    const t = this.clock - p.at;
    return t > 2400 ? 0 : Math.sin(t * 0.013) * (1 - Math.exp(-t / 120)) * Math.exp(-t / 600);
  }

  /** Remember a duck drawn at (x, y) at size k, so it can be tapped. `leaves`: which way it goes after DUCK_AT taps, if it does. Ducklings get extra room for a finger. */
  private duckTarget(id: number, x: number, y: number, k: number, side: Side, leaves?: Side) {
    const pad = k < 0.8 ? 10 : 6;
    this.targets.push({ id, kind: 'duck', cat: 0, side, l: x - 18 * k - pad, r: x + 18 * k + pad, t: y - 21 * k - pad, b: y + 3 + pad, leaves });
  }

  // ---------- drawing ----------

  /** Draw the visible stretch of path. */
  draw(pen: Pen) {
    const { W, H, offset } = this, hw = halfWidth(W);
    this.drawPath(pen, offset - 40, offset + H + 40, hw);

    const items: Drawable[] = [];
    const sway = this.still ? 0 : lerp(4, 1.5, this.duskLevel);
    const gone = (x: number) => x < -90 || x > W + 90;

    // things stand on their base, so look a little below the screen for tall ones
    for (const sp of spotsBetween(offset - 10, offset + H + 140, W)) {
      const y = sp.y - offset, p = this.pokes.get(sp.id), dropped = p?.drops.length ?? 0;
      const sw = (Math.sin(this.phase + sp.id * 1.7) * sway + this.rustle(p)) / sp.s;
      if (dropped) items.push({ y: y + 12, paint: () => this.drawFallen(pen, sp, y, p!) });
      if (p?.leftAt !== undefined) {
        const t = this.clock - p.leftAt, x = sp.x + p.dir * leftBy(t, sp.s, this.still, sp.kind, p.rolls);
        if (!gone(x)) items.push({ y, paint: () => leaving(pen, sp.kind, x, y, sp.s, sw, sp.id, t, dropped, this.still, p.dir, p.rolls) });
        continue;
      }
      const box = boxOf(sp), pad = 6;
      items.push({
        y,
        paint: () => thing(pen, sp.kind, sp.x, y, sp.s, sw, sp.id, dropped),
        target: BIG.has(sp.kind)
          ? { id: sp.id, kind: sp.kind, cat: 0, side: sp.side, l: box.l - pad, r: box.r + pad, t: box.t - offset - pad, b: y + pad }
          : undefined,
      });
    }

    for (const k of catsBetween(offset - 10, offset + H + 140)) {
      const side = catSide(k), x = catX(k, W), y = catY(k) - offset, seed = k * 31;
      const p = this.pokes.get(CAT_ID + k);
      if (p?.leftAt !== undefined) {
        const t = this.clock - p.leftAt, mood = CAT_MOODS[k % 3];
        if (mood === 'lie') {
          items.push({ y, paint: () => lyingCat(pen, x, y, side, this.clock, seed, this.still) });
          continue;
        }
        const cx = x + p.dir * t * (mood === 'run' ? CAT_RUN : CAT_WALK);
        if (!gone(cx)) items.push({ y, paint: () => walkingCat(pen, cx, y, p.dir, t, seed, mood === 'run', this.still) });
        continue;
      }
      const excite = p && !this.still ? clamp(1 - (this.clock - p.at) / 1500, 0, 1) : 0;
      items.push({
        y,
        paint: () => cat(pen, x, y, side, this.clock, seed, this.still, excite),
        target: { id: CAT_ID + k, kind: 'cat', cat: k, side, l: x - 32, r: x + 32, t: y - 56, b: y + 6 },
      });
    }

    for (const pd of pondsBetween(offset - 40, offset + H + 100, W)) {
      const y = pd.y - offset;
      items.push({ y, paint: () => this.drawPond(pen, pd, y, Math.sin(this.phase + pd.j) * sway) });
    }

    // back to front: things further down the screen are nearer
    items.sort((a, b) => a.y - b.y);
    this.targets = [];
    this.aloft = [];
    for (const it of items) {
      it.paint();
      if (it.target) this.targets.push(it.target);
    }
    for (const fly of this.aloft) fly();

    if (!this.still) this.drawBirds(pen);
  }

  /** The two edges of the path and a few pebbles on it, on fixed world rows so they stay put. */
  private drawPath(pen: Pen, y0: number, y1: number, hw: number) {
    const { W, offset } = this, STEP = 22;
    pen.place(0, 0);
    for (const side of [-1, 1] as const) {
      const pts: Pt[] = [];
      for (let i = Math.floor(y0 / STEP); i * STEP <= y1; i++) {
        const y = i * STEP, jx = (hash(i, side, 7) - 0.5) * 2.2, jy = (hash(i, side, 8) - 0.5) * 2.2;
        pts.push([centre(y, W) + side * hw * (1 + 0.06 * Math.sin(y * 0.02)) + jx, y - offset + jy]);
      }
      pen.line(pts, 0, 0);
    }
    for (let i = Math.floor(y0 / 34); i * 34 <= y1; i++) {
      if (hash(i, 11) < 0.55) continue;
      const y = i * 34 + hash(i, 12) * 20;
      pen.place(centre(y, W) + (hash(i, 13) - 0.5) * hw * 1.4, y - offset);
      pen.line([[-3, 0], [3, 0.5]], i);
    }
  }

  /** Apples that fell: dropping, bouncing twice, rolling a little, then resting where the tree stood. */
  private drawFallen(pen: Pen, sp: Spot, y: number, p: Poke) {
    const s = sp.s;
    p.drops.forEach((at, i) => {
      const ground = 4 + hash(sp.id, i, 5) * 8 - 3 * s;
      const h0 = ground - (CANOPY + APPLES[i][1]) * s, t = this.clock - at;
      const settle = Math.sqrt((2 * h0) / G) + 400;
      const roll = (hash(sp.id, i, 6) - 0.5) * 18 * Math.min(1, t / settle);
      pen.place(sp.x, y, s);
      apple(pen, APPLES[i][0] + roll / s, (ground - fallHeight(t, h0, !this.still)) / s, sp.id + 20 + i);
    });
  }

  /** A pond at screen y: reeds at the far end, ducks on the far bank, a duck and ducklings swimming round. */
  private drawPond(pen: Pen, pd: Pond, y: number, sw: number) {
    const { cx, rx, ry, side, j } = pd, k = Math.min(1.15, rx / 45), seed = 9000 + j * 37;
    pen.place(0, 0);
    pen.loop(cx, y, rx, ry, seed, { turns: 1.1, bump: 0.12 });
    reeds(pen, cx + side * rx * 0.8, y - ry * 0.5, sw, seed + 5);

    const who = pondDucks(this.seed, j);
    who.poses.forEach((pose, i) => {
      const [u, face] = BANK[i];
      const dx = side * u * rx, id = DUCK_ID + j * 10 + 5 + i, p = this.pokes.get(id), dseed = seed + 10 + i * 7;
      // on the highest bit of bank under the duck, so the pond's edge never cuts through it
      const ground = y - ry * Math.sqrt(1 - (Math.max(0, Math.abs(dx) - 15 * k) / rx) ** 2) - 1;
      if (p?.leftAt !== undefined) {
        this.drawLeavingDuck(pen, cx + dx, ground, p.dir, k, dseed, this.clock - p.leftAt, duckLeaves(j, i));
        return;
      }
      const wig = this.wiggle(p), x = cx + dx + wig * 3, facing = (side * face) as Side;
      // a tapped duck that was dozing opens its eyes for a moment
      const awake = pose === 'doze' && p && this.clock - p.at < 1500 ? 'rest' : pose;
      duck(pen, x, ground, facing, k, dseed, awake, wig);
      // flying ducks go over the path, waddling ones the way they face
      this.duckTarget(id, x, ground, k, side, duckLeaves(j, i) === 'fly' ? (-side as Side) : facing);
    });

    const ax = rx * 0.6 - 6, ay = ry * 0.55, lane = y + ry * 0.18;
    const th0 = (this.still ? 0 : this.clock * SWIM) + j * 2;
    for (let i = 0; i <= who.ducklings; i++) {
      const th = th0 - i * 1.2, id = DUCK_ID + j * 10 + i, wig = this.wiggle(this.pokes.get(id)), s = i ? k * 0.55 : k;
      const x = cx + Math.cos(th) * ax + wig * 2.5 * s, dy = lane + Math.sin(th) * ay - Math.abs(wig) * s;
      duck(pen, x, dy, Math.sin(th) < 0 ? 1 : -1, s, seed + 30 + i * 7, 'swim', wig);
      this.duckTarget(id, x, dy, s, side);
    }
  }

  /** A duck leaving the bank t ms ago, toward `dir`: waddling off, or taking off and flying away. */
  private drawLeavingDuck(pen: Pen, x0: number, ground: number, dir: Side, k: number, seed: number, t: number, how: 'fly' | 'waddle') {
    if (how === 'waddle') {
      const x = x0 + dir * t * WADDLE, y = ground, stride = this.still ? 0 : Math.sin(t * 0.011);
      // a waddle rocks side to side and bobs with each step
      const bob = this.still ? 0 : Math.abs(stride) * 1.5;
      if (x > -60 && x < this.W + 60) duck(pen, x + stride * 1.2, y - bob, dir, k, seed, 'walk', stride);
      return;
    }
    // a short run-up of flaps, then up and away, faster as it goes
    const lift = Math.min(1, t / 600), x = x0 + dir * t * FLY * lift;
    const y = ground - 7 * k - 8 * k * lift - t * CLIMB * lift * lift;
    const beat = this.still ? 0.5 : Math.sin(t * 0.035);
    if (x > -60 && x < this.W + 60 && y > -60) this.aloft.push(() => duck(pen, x, y, dir, k, seed, 'fly', beat));
  }

  /**
   * Birds crossing overhead. Crossings alternate between a flock of 1-3 small
   * birds and 1-2 plump ones, and change direction every second crossing.
   */
  private drawBirds(pen: Pen) {
    const t = this.clock - BIRDS_FIRST;
    if (t < 0) return;
    const n = Math.floor(t / BIRDS_EVERY), u = (t - n * BIRDS_EVERY) / FLIGHT;
    if (u >= 1) return;
    const { W, H } = this, plump = n % 2 === 1, dir: Side = Math.floor(n / 2) % 2 ? -1 : 1;
    const count = 1 + Math.floor(hash(n, 1) * (plump ? 2 : 3));
    const gap = plump ? 60 : 20, rowGap = plump ? 22 : 10;
    const lead = dir > 0 ? lerp(-30, W + 90, u) : lerp(W + 30, -90, u);
    const base = H * (0.2 + hash(n, 2) * 0.45) - u * H * 0.12;
    for (let i = 0; i < count; i++) {
      const x = lead - dir * i * gap;
      const y = base + (i % 2 ? 1 : -1) * rowGap * Math.ceil(i / 2) + Math.sin(u * 6 + i) * 4;
      const seed = 7000 + n * 13 + i * 5;
      if (plump) plumpBird(pen, x, y, dir, Math.sin(this.clock * 0.004 + i * 1.7), seed);
      else bird(pen, x, y, Math.sin(this.clock * 0.006 + i * 1.7), seed);
    }
  }
}

/** Height above the ground, t ms after being dropped from h0 px. Bounces twice unless `bounce` is off. */
export function fallHeight(t: number, h0: number, bounce: boolean) {
  const down = Math.sqrt((2 * h0) / G);
  if (t < down) return h0 - 0.5 * G * t * t;
  if (!bounce) return 0;
  let v = G * down * 0.35;
  t -= down;
  for (let i = 0; i < 2; i++) {
    const air = (2 * v) / G;
    if (t < air) return v * t - 0.5 * G * t * t;
    t -= air;
    v *= 0.35;
  }
  return 0;
}
