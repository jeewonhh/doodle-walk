/**
 * Walk state and per-frame logic, independent of React and Skia.
 *
 * An endless path seen from above. Swiping up walks forward, so the scenery
 * moves up like a feed. A cat sits by the path every CAT_EVERY dp, alternating
 * sides, so the reward is predictable. Birds cross overhead on a fixed timer;
 * they are only ambience and are never counted.
 */
import { Doodle, Pen, Pt, hash, lerp } from '../draw/doodle';
import { WindDown } from '../session/windDown';
import { KINDS, Scenery, bird, cat, extent, isBig, plumpBird } from './scenery';

export const PX_PER_M = 40;
const CHUNK = 52;
const CAT_EVERY = 1100;
/** ms of walk time before the first flock, between flocks, and for one crossing. */
const BIRDS_FIRST = 5000, BIRDS_EVERY = 20000, FLIGHT = 9000;

interface Slot { wy: number; x: number; kind: Scenery; s: number; seed: number }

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
  beginDrag() { if (!this.ended) { this.dragging = true; this.vel = 0; } }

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
    if (resetPath) { this.offset = 0; this.vel = 0; this.catsMet = 0; }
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

    const items: { y: number; paint: () => void }[] = [];
    const visible = (y: number) => y >= -10 && y <= H + 140;

    const c0 = Math.floor((offset - 120) / CHUNK), c1 = Math.ceil((offset + H + 160) / CHUNK);
    for (let c = c1; c >= c0; c--) {
      for (const side of [-1, 1]) {
        const it = this.slot(c, side);
        if (!it) continue;
        const y = it.wy - offset;
        if (!visible(y) || this.crowded(c, side, it)) continue;
        items.push({ y, paint: () => it.kind(d, it.x, y, it.s, Math.sin(phase + it.seed) * swayAmp, it.seed) });
      }
    }

    for (let k = Math.max(1, Math.floor((offset - 200) / CAT_EVERY)); k * CAT_EVERY - 400 < offset + H + 200; k++) {
      const wy = k * CAT_EVERY - 400, y = wy - offset, side = k % 2 ? -1 : 1;
      if (!visible(y)) continue;
      const x = this.pathCenter(wy) + side * (hw + 32);
      items.push({ y, paint: () => cat(d, x, y, side, now, k * 31, this.reduceMotion) });
    }

    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.paint();

    if (!this.reduceMotion) this.drawBirds(W, H);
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
