/**
 * The drawing interface everything in the scene is drawn with, and Pencil, the
 * canvas implementation of it.
 *
 * Shapes are given in local units: call place() first, then (u, v) lands at
 * (x + u * sx, y + v * sy) on screen. Up is negative v, so things stand on (0, 0).
 *
 * Every line is straight segments between its points, each point nudged by a
 * fixed wobble. That is what makes the lines squiggly; it is the same every
 * frame, so they hold still.
 *
 * Solid shapes (a canopy, a cat's body) are filled with paper, so they hide
 * whatever was drawn before them instead of showing lines crossing through.
 */
import { hash } from './math';

export type Pt = [number, number];

export interface LoopShape {
  /** How many times round: a bit over 1 overshoots the start, under 1 leaves it open like a scribble. */
  turns?: number;
  /** How bumpy the outline is. */
  bump?: number;
  /** Filled with paper, hiding what is behind it. */
  solid?: boolean;
}

/**
 * A temporary bend of everything drawn, around a screen point (x, y), applied
 * in this order: round (0-1, reshapes something that fits in an rx by ry
 * ellipse toward a circle of radius r, by stretching it, never puffing it up),
 * squash (1 = none, under 1 flattens and widens), bend (curves it like rubber:
 * points shift sideways by bend * dy² / 50 px), then rot (radians, clockwise).
 */
export interface Warp {
  x: number; y: number;
  round?: number; rx?: number; ry?: number; r?: number;
  squash?: number; bend?: number; rot?: number;
}

export interface Pen {
  place(x: number, y: number, sx?: number, sy?: number): void;
  /** Bend everything drawn from now on, until warp(null). Lasts across place(). */
  warp(w: Warp | null): void;
  /** A wobbly pencil line through the points. */
  line(pts: Pt[], seed: number, wobble?: number): void;
  /** A hand-drawn ellipse. */
  loop(cx: number, cy: number, rx: number, ry: number, seed: number, shape?: LoopShape): void;
  /** A closed wobbly outline filled with paper, hiding what is behind it. */
  outline(pts: Pt[], seed: number): void;
  /** A filled dot, for eyes and apples. */
  dot(u: number, v: number, r: number): void;
}

/** How far, in px, each point of a line may sit off where it was meant to go. */
export const WOBBLE = 1.1;

/** What is drawn after a solid shape, up to the next one: the shape's paper fill, then pencil on top. */
export interface Layer { mask: Path2D | null; strokes: Path2D; dots: Path2D }

/**
 * Turns shapes in local units into points on screen: placement, the fixed
 * wobble, and any warp. What is then done with the points is up to the subclass.
 */
abstract class Plotter implements Pen {
  private x = 0;
  private y = 0;
  private sx = 1;
  private sy = 1;
  private w: Warp | null = null;

  place(x: number, y: number, sx = 1, sy = Math.abs(sx)) {
    this.x = x; this.y = y; this.sx = sx; this.sy = sy;
  }

  warp(w: Warp | null) { this.w = w; }

  private onScreen(pts: Pt[], seed: number, wobble: number): Pt[] {
    const q = pts.map(([u, v], i): Pt => [
      this.x + u * this.sx + (hash(seed, i, 1) - 0.5) * 2 * wobble,
      this.y + v * this.sy + (hash(seed, i, 2) - 0.5) * 2 * wobble,
    ]);
    if (!this.w) return q;
    // while warped, long straight bits are split up so they bend with the rest, not stay straight
    const out: Pt[] = [q[0]];
    for (let i = 1; i < q.length; i++) {
      const [ax, ay] = q[i - 1], [bx, by] = q[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4);
      for (let j = 1; j <= n; j++) out.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
    }
    return out.map(([x, y]) => this.warped(x, y));
  }

  private warped(x: number, y: number): Pt {
    const w = this.w;
    if (!w) return [x, y];
    const sq = w.squash ?? 1, rot = w.rot ?? 0, k = w.round ?? 0;
    let dx = x - w.x, dy = y - w.y;
    if (k && w.rx && w.ry && w.r) {
      dx *= 1 + (w.r / w.rx - 1) * k;
      dy *= 1 + (w.r / w.ry - 1) * k;
    }
    dy *= sq;
    dx *= 1 + (1 - sq) * 0.6;
    dx += ((w.bend ?? 0) * dy * dy) / 50;
    const c = Math.cos(rot), s = Math.sin(rot);
    return [w.x + dx * c - dy * s, w.y + dx * s + dy * c];
  }

  line(pts: Pt[], seed: number, wobble = WOBBLE) {
    if (pts.length > 1) this.stroke(this.onScreen(pts, seed, wobble));
  }

  loop(cx: number, cy: number, rx: number, ry: number, seed: number, shape: LoopShape = {}) {
    const q = this.onScreen(loopPoints(cx, cy, rx, ry, seed, shape), seed * 7, WOBBLE);
    if (shape.solid) this.solid(q, false);
    else this.stroke(q);
  }

  outline(pts: Pt[], seed: number) {
    if (pts.length > 2) this.solid(this.onScreen(pts, seed, WOBBLE), true);
  }

  dot(u: number, v: number, r: number) {
    const [x, y] = this.warped(this.x + u * this.sx, this.y + v * this.sy);
    this.spot(x, y, r * Math.abs(this.sx));
  }

  /** A pencil line through screen points. */
  protected abstract stroke(q: Pt[]): void;
  /** A paper-filled shape through screen points. @param closed draw the line back to the start too; a loop leaves its overshooting end as it is */
  protected abstract solid(q: Pt[], closed: boolean): void;
  /** A filled dot on screen. */
  protected abstract spot(x: number, y: number, r: number): void;
}

/** Collects one frame of drawing as layers of Path2Ds, so a frame takes a few canvas calls, not thousands. */
export class Pencil extends Plotter {
  layers: Layer[] = [];

  constructor() { super(); this.clear(); }

  clear() {
    this.layers = [{ mask: null, strokes: new Path2D(), dots: new Path2D() }];
    this.place(0, 0);
  }

  private get top() { return this.layers[this.layers.length - 1]; }

  protected stroke(q: Pt[]) { trace(this.top.strokes, q); }

  protected solid(q: Pt[], closed: boolean) {
    const mask = new Path2D();
    trace(mask, q);
    mask.closePath();
    const layer: Layer = { mask, strokes: new Path2D(), dots: new Path2D() };
    trace(layer.strokes, q);
    if (closed) layer.strokes.closePath();
    this.layers.push(layer);
  }

  protected spot(x: number, y: number, r: number) {
    this.top.dots.moveTo(x + r, y);
    this.top.dots.arc(x, y, r, 0, Math.PI * 2);
  }
}

/** Draws nothing, only notes how far down a drawing reaches, exactly as a Pencil would draw it. */
export class Probe extends Plotter {
  lowest = -Infinity;
  protected stroke(q: Pt[]) { for (const [, y] of q) this.lowest = Math.max(this.lowest, y); }
  protected solid(q: Pt[]) { this.stroke(q); }
  protected spot(_x: number, y: number, r: number) { this.lowest = Math.max(this.lowest, y + r); }
}

function trace(path: Path2D, q: Pt[]) {
  path.moveTo(q[0][0], q[0][1]);
  for (let i = 1; i < q.length; i++) path.lineTo(q[i][0], q[i][1]);
}

/**
 * Points of a hand-drawn ellipse: 26 points a turn, starting at a seeded angle,
 * a little lumpy, spiralling slightly outward, so the end overshoots the start.
 */
export function loopPoints(cx: number, cy: number, rx: number, ry: number, seed: number,
  { turns = 1.15, bump = 0.08 }: LoopShape = {}): Pt[] {
  const n = 26, start = hash(seed, 99) * 6, pts: Pt[] = [];
  for (let i = 0; i <= n * turns; i++) {
    const a = (i / n) * Math.PI * 2 + start, k = 1 + bump * Math.sin(a * 3 + seed) + i * 0.002;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return pts;
}
