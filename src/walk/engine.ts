/**
 * Walk state and per-frame logic, independent of React and Skia.
 *
 * An endless path seen from above. Swiping up walks forward, so the scenery
 * moves up like a feed. A cat sits by the path every CAT_EVERY dp, alternating
 * sides, so the reward is predictable. Birds cross overhead on a fixed timer;
 * they are only ambience and are never counted.
 *
 * Tapping things gets fixed responses, never random ones: trees and bushes
 * rustle, apple trees drop an apple per tap from the APPLE_TAPS-th tap, and
 * at RUN_TAPS a tree or bush runs across the path and away. A cat wiggles its
 * tail, and at CAT_TAPS does what CAT_REACTIONS lists for its place in the walk.
 */
import { Doodle, Pen, Pt, hash, lerp } from '../draw/doodle';
import { WindDown } from '../session/windDown';
import {
  APPLES, APPLE_R, KINDS, Scenery, apple, appleTree, bird, bush, cat, extent, isBig, lyingCat, pine, plumpBird, tree,
  walkingCat,
} from './scenery';

export const PX_PER_M = 40;
const CHUNK = 52;
const CAT_EVERY = 1100;
/** ms of walk time before the first flock, between flocks, and for one crossing. */
const BIRDS_FIRST = 5000, BIRDS_EVERY = 20000, FLIGHT = 9000;

const APPLE_TAPS = 3, RUN_TAPS = 8, CAT_TAPS = 3;
/** Cat k reacts with CAT_REACTIONS[k % 3]. */
const CAT_REACTIONS = ['lie', 'walk', 'run'] as const;
/** dp/ms */
const RUN_SPEED = 0.22, CAT_WALK = 0.05, CAT_RUN = 0.2;
/** Gravity for falling apples, dp/ms^2. */
const G = 0.0016;
const CAT_ID = 1e7;
const TAPPABLE: Scenery[] = [tree, appleTree, pine, bush];

interface Slot { wy: number; x: number; kind: Scenery; s: number; seed: number }
/** What the user has done to one item. Times are walk clock ms. */
interface Poke { taps: number; at: number; drops: number[]; reactedAt: number; dir: number }
interface Hit { id: number; l: number; r: number; t: number; b: number; cat: number; kind?: Scenery; side: number }

/** Height above ground of something dropped from h0 dp t ms ago. It bounces twice unless `bounce` is off. */
function fallHeight(t: number, h0: number, bounce: boolean) {
  const t1 = Math.sqrt((2 * h0) / G);
  if (t < t1) return h0 - 0.5 * G * t * t;
  if (!bounce) return 0;
  let v = G * t1 * 0.35;
  t -= t1;
  for (let i = 0; i < 2; i++) {
    const dur = (2 * v) / G;
    if (t < dur) return v * t - 0.5 * G * t * t;
    t -= dur; v *= 0.35;
  }
  return 0;
}

export class WalkEngine {
  offset = 0;
  catsMet = 0;
  ended = false;
  reduceMotion = false;

  private W = 0;
  private vel = 0;
  private dragging = false;
  private lastStepAt = 0;
  // integrated, not now * speed: the speed eases down over the session and Date.now() is huge
  private swayPhase = 0;
  private clock = 0;
  private pokes = new Map<number, Poke>();
  private hits: Hit[] = [];
  private coasting = false;

  readonly doodle: Doodle;

  constructor(pen: Pen, public session: WindDown) {
    this.doodle = new Doodle(pen);
    this.setSketchy(true);
  }

  setSketchy(on: boolean) {
    this.doodle.sketchy = on;
    this.doodle.amp = on ? 1.1 : 0.3;
  }

  get meters() { return Math.round(this.offset / PX_PER_M); }

  private pathCenter(wy: number) {
    const W = this.W;
    return W / 2 + Math.sin(wy * 0.0035) * W * 0.13 + Math.sin(wy * 0.0011 + 1) * W * 0.06;
  }

  private pathHalf() { return Math.min(70, this.W * 0.15); }

  /** The item planned for chunk c on one side. Depends only on c, side and width, so it never pops while scrolling. */
  private slot(c: number, side: number): Slot | null {
    if (hash(c * 2 + (side > 0 ? 1 : 0)) < 0.3) return null;
    const hw = this.pathHalf(), wy = c * CHUNK + hash(c + side * 9) * 24;
    const edge = this.pathCenter(wy) + side * (hw + 16);
    const room = side < 0 ? edge - 16 : this.W - 16 - edge;
    if (room < 20) return null;
    const kind = KINDS[Math.floor(hash(c * 5 + side) * KINDS.length)];
    const big = isBig(kind);
    const frac = big ? 0.35 + hash(c * 11 + side) * 0.55 : hash(c * 11 + side) * 0.9;
    return { wy, x: edge + side * room * frac, kind, s: big ? 0.8 + hash(c * 13) * 0.5 : 1, seed: c * 17 + side };
  }

  /** Intersection of two items' boxes as a fraction of the smaller box (0..1). */
  private overlap(a: Slot, b: Slot) {
    const [al, ar, at] = extent(a.kind, a.s), [bl, br, bt] = extent(b.kind, b.s);
    const w = Math.min(a.x + ar, b.x + br) - Math.max(a.x + al, b.x + bl);
    const h = Math.min(a.wy, b.wy) - Math.max(a.wy + at, b.wy + bt);
    if (w <= 0 || h <= 0) return 0;
    return (w * h) / Math.min((ar - al) * -at, (br - bl) * -bt);
  }

  /**
   * A planned item is dropped if an item below it would mostly hide it, if it
   * would touch both items below it (a pile of three), or if it sits on a cat.
   * A light overlap between two items is fine.
   */
  private crowded(c: number, side: number, it: Slot) {
    let touching = 0;
    for (const k of [1, 2]) {
      const other = this.slot(c + k, side);
      const o = other ? this.overlap(it, other) : 0;
      if (o > 0.4) return true;
      if (o > 0) touching++;
    }
    if (touching === 2) return true;
    const k = Math.round((it.wy + 400) / CAT_EVERY), dy = it.wy - (k * CAT_EVERY - 400);
    return k >= 1 && side === (k % 2 ? -1 : 1) && dy > -60 && dy < 100;
  }

  // ---------- input ----------
  beginDrag() {
    if (this.ended) return;
    // a touch that stops a fling isn't a tap on whatever was sliding past
    this.coasting = Math.abs(this.vel) > 0.05;
    this.dragging = true; this.vel = 0;
  }

  /** A tap at screen point (x, y) dp. Hits the frontmost tappable thing drawn last frame. */
  tap(x: number, y: number) {
    if (this.ended || this.coasting) return;
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (x < h.l || x > h.r || y < h.t || y > h.b) continue;
      let p = this.pokes.get(h.id);
      if (!p) this.pokes.set(h.id, p = { taps: 0, at: -1e9, drops: [], reactedAt: 0, dir: 0 });
      if (p.reactedAt) return;
      p.taps++; p.at = this.clock;
      if (h.kind) {
        if (h.kind === appleTree && p.taps >= APPLE_TAPS && p.drops.length < APPLES.length) p.drops.push(this.clock);
        if (p.taps >= RUN_TAPS) { p.reactedAt = this.clock; p.dir = -h.side; }
      } else if (p.taps >= CAT_TAPS) {
        p.reactedAt = this.clock;
        p.dir = CAT_REACTIONS[h.cat % 3] === 'walk' ? h.side : -h.side;
      }
      return;
    }
  }

  /** Sideways shake of a freshly tapped item, in dp. */
  private rustle(p: Poke | undefined) {
    if (!p || this.reduceMotion) return 0;
    const t = this.clock - p.at;
    return t > 900 ? 0 : Math.sin(t * 0.04) * 6 * Math.exp(-t / 250);
  }

  /** Finger moved by dy dp (positive = up = forward). */
  drag(dy: number, now: number) {
    if (this.ended) return;
    this.offset = Math.max(0, this.offset + dy * this.session.feel(now).drag);
  }

  /** Finger lifted with velocity vy in dp/ms (positive = up). */
  release(vy: number, now: number) {
    this.dragging = false;
    if (this.ended) return;
    const P = this.session.feel(now);
    this.vel = Math.max(-P.maxV, Math.min(P.maxV, vy * P.drag));
  }

  // ---------- frame ----------
  /** Advance one frame. Returns true when the session just ended. */
  step(now: number): boolean {
    const P = this.session.feel(now);
    if (!this.dragging && Math.abs(this.vel) > 0.01) {
      this.offset += this.vel * 16;
      this.vel *= P.decay;
      if (this.offset < 0) { this.offset = 0; this.vel = 0; }
    }

    const dt = this.lastStepAt ? now - this.lastStepAt : 0;
    this.lastStepAt = now;
    this.clock += dt;
    this.swayPhase += dt * lerp(0.0009, 0.0004, this.session.duskLevel(now));

    if (!this.ended && this.session.isOver(now)) {
      this.ended = true; this.vel = 0; this.dragging = false;
      return true;
    }
    return false;
  }

  /** Continue after the screen was hidden for pausedMs. That time doesn't count toward the session. */
  resume(pausedMs: number) {
    this.session.shift(pausedMs);
    this.lastStepAt = 0;
  }

  restart(now: number, resetPath: boolean) {
    this.session.restart(now);
    this.ended = false;
    if (resetPath) { this.offset = 0; this.vel = 0; this.catsMet = 0; this.pokes.clear(); }
  }

  /** Draw the visible stretch of path into the pen for a W x H canvas (dp). */
  draw(W: number, H: number, now: number) {
    this.W = W;
    const { offset } = this, d = this.doodle, ep = this.session.duskLevel(now);

    // a cat counts as met once it passes the top 15% of the screen
    this.catsMet = Math.max(this.catsMet, Math.ceil((offset + H * 0.15 + 400) / CAT_EVERY) - 1);

    const swayAmp = this.reduceMotion ? 0 : lerp(4, 1.5, ep), phase = this.swayPhase;
    const hw = this.pathHalf();
    const top = offset + H + 40, bot = offset - 40;

    const step = 22;
    for (const sgn of [-1, 1]) {
      const pts: Pt[] = [];
      for (let wy = Math.floor(bot / step) * step; wy <= top; wy += step)
        pts.push([this.pathCenter(wy) + sgn * hw * (1 + 0.06 * Math.sin(wy * 0.02)), wy - offset]);
      d.line(pts, sgn * 50 + Math.floor(bot / step));
    }

    for (let c = Math.floor(bot / 34); c <= top / 34; c++) {
      if (hash(c * 3.1) < 0.55) continue;
      const wy = c * 34 + hash(c) * 20, x = this.pathCenter(wy) + (hash(c * 7) - 0.5) * hw * 1.4, y = wy - offset;
      d.line([[x - 3, y], [x + 3, y + 0.5]], c);
    }

    const items: { y: number; paint: () => void; hit?: Hit }[] = [];
    const visible = (y: number) => y >= -10 && y <= H + 140;
    const offscreen = (x: number) => x < -90 || x > W + 90;
    const clock = this.clock, pad = 6;

    const c0 = Math.floor((offset - 120) / CHUNK), c1 = Math.ceil((offset + H + 160) / CHUNK);
    for (let c = c1; c >= c0; c--) {
      for (const side of [-1, 1]) {
        const it = this.slot(c, side);
        if (!it) continue;
        const y = it.wy - offset;
        if (!visible(y) || this.crowded(c, side, it)) continue;
        const p = this.pokes.get(it.seed), sw = Math.sin(phase + it.seed) * swayAmp + this.rustle(p);
        const dropped = p?.drops.length ?? 0;
        if (dropped) items.push({ y: y + 12, paint: () => this.drawApples(it, y, p!) });

        if (p?.reactedAt) {
          const t = clock - p.reactedAt, x = it.x + p.dir * t * RUN_SPEED;
          if (offscreen(x)) continue;
          items.push({ y, paint: () => this.drawRunning(it, x, y, t, sw, dropped) });
          continue;
        }
        const [l, r, top] = extent(it.kind, it.s);
        items.push({
          y,
          paint: () => it.kind === appleTree
            ? appleTree(d, it.x, y, it.s, sw, it.seed, dropped)
            : it.kind(d, it.x, y, it.s, sw, it.seed),
          hit: TAPPABLE.includes(it.kind)
            ? { id: it.seed, l: it.x + l - pad, r: it.x + r + pad, t: y + top - pad, b: y + pad, cat: 0, kind: it.kind, side }
            : undefined,
        });
      }
    }

    for (let k = Math.max(1, Math.floor((offset - 200) / CAT_EVERY)); k * CAT_EVERY - 400 < offset + H + 200; k++) {
      const wy = k * CAT_EVERY - 400, y = wy - offset, side = k % 2 ? -1 : 1;
      if (!visible(y)) continue;
      const x = this.pathCenter(wy) + side * (hw + 32), seed = k * 31, p = this.pokes.get(CAT_ID + k);
      if (p?.reactedAt) {
        const t = clock - p.reactedAt, how = CAT_REACTIONS[k % 3];
        if (how === 'lie') { items.push({ y, paint: () => lyingCat(d, x, y, side, clock, seed, this.reduceMotion) }); continue; }
        const cx = x + p.dir * t * (how === 'run' ? CAT_RUN : CAT_WALK);
        if (!offscreen(cx)) items.push({ y, paint: () => walkingCat(d, cx, y, p.dir, t, seed, how === 'run') });
        continue;
      }
      const excite = p && !this.reduceMotion ? Math.max(0, 1 - (clock - p.at) / 1500) : 0;
      items.push({
        y,
        paint: () => cat(d, x, y, side, now, seed, this.reduceMotion, excite),
        hit: { id: CAT_ID + k, l: x - 32, r: x + 32, t: y - 56, b: y + pad, cat: k, side },
      });
    }

    items.sort((a, b) => a.y - b.y);
    this.hits.length = 0;
    for (const it of items) {
      it.paint();
      if (it.hit) this.hits.push(it.hit);
    }

    if (!this.reduceMotion) this.drawBirds(W, H);
  }

  /** Apples that fell from a tree: falling, bouncing, then resting where the tree stood. */
  private drawApples(it: Slot, y: number, p: Poke) {
    const s = it.s, top = y - 52 * s;
    p.drops.forEach((at, i) => {
      const ground = y + 4 + hash(it.seed + i) * 8 - APPLE_R * s;
      const h0 = ground - (top + APPLES[i][1] * s), t = this.clock - at;
      const settle = Math.sqrt((2 * h0) / G) + 400;
      const roll = (hash(it.seed * 3 + i) - 0.5) * 18 * Math.min(1, t / settle);
      apple(this.doodle, it.x + APPLES[i][0] * s + roll, ground - fallHeight(t, h0, !this.reduceMotion), s, it.seed + 20 + i);
    });
  }

  /** A tree or bush that has had enough, hopping away on two little legs. `t` is ms since it left. */
  private drawRunning(it: Slot, x: number, y: number, t: number, sw: number, dropped: number) {
    const d = this.doodle, s = it.s;
    const hop = this.reduceMotion ? 0 : Math.abs(Math.sin(t * 0.018)) * 5;
    const base = y - 7 * s - hop, k = Math.sin(t * 0.025) * 4 * s, gap = (it.kind === bush ? 9 : 4) * s;
    d.line([[x - gap, base], [x - gap + k, y]], it.seed + 40);
    d.line([[x + gap, base], [x + gap - k, y]], it.seed + 41);
    if (it.kind === appleTree) appleTree(d, x, base, s, sw, it.seed, dropped);
    else it.kind(d, x, base, s, sw, it.seed);
  }

  /**
   * Birds crossing the screen. Crossings alternate between a flock of 1-3 small
   * birds and 1-2 plump ones; direction flips every two crossings.
   */
  private drawBirds(W: number, H: number) {
    const t = this.clock - BIRDS_FIRST;
    if (t < 0) return;
    const n = Math.floor(t / BIRDS_EVERY), u = (t - n * BIRDS_EVERY) / FLIGHT;
    if (u >= 1) return;
    const plump = n % 2 === 1, dir = Math.floor(n / 2) % 2 ? -1 : 1;
    const count = 1 + Math.floor(hash(n * 3.7) * (plump ? 2 : 3));
    const gap = plump ? 60 : 20, rowGap = plump ? 22 : 10;
    const lead = dir > 0 ? lerp(-30, W + 90, u) : lerp(W + 30, -90, u);
    const y0 = H * (0.2 + hash(n * 5.3) * 0.45) - u * H * 0.12;
    for (let i = 0; i < count; i++) {
      const x = lead - dir * i * gap;
      const y = y0 + (i % 2 ? 1 : -1) * rowGap * Math.ceil(i / 2) + Math.sin(u * 6 + i) * 4;
      const seed = 7000 + n * 13 + i * 5;
      if (plump) plumpBird(this.doodle, x, y, dir, Math.sin(this.clock * 0.004 + i * 1.7), seed);
      else bird(this.doodle, x, y, Math.sin(this.clock * 0.006 + i * 1.7), seed);
    }
  }
}
