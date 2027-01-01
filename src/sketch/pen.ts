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

export interface Pen {
  place(x: number, y: number, sx?: number, sy?: number): void;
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

/** Collects one frame of drawing as layers of Path2Ds, so a frame takes a few canvas calls, not thousands. */
export class Pencil implements Pen {
  layers: Layer[] = [];
  private x = 0;
  private y = 0;
  private sx = 1;
  private sy = 1;

  constructor() { this.clear(); }

  clear() {
    this.layers = [{ mask: null, strokes: new Path2D(), dots: new Path2D() }];
    this.place(0, 0);
  }

  place(x: number, y: number, sx = 1, sy = Math.abs(sx)) {
    this.x = x; this.y = y; this.sx = sx; this.sy = sy;
  }

  private get top() { return this.layers[this.layers.length - 1]; }

  private onScreen(pts: Pt[], seed: number, wobble: number): Pt[] {
    return pts.map(([u, v], i) => [
      this.x + u * this.sx + (hash(seed, i, 1) - 0.5) * 2 * wobble,
      this.y + v * this.sy + (hash(seed, i, 2) - 0.5) * 2 * wobble,
    ]);
  }

  line(pts: Pt[], seed: number, wobble = WOBBLE) {
    if (pts.length > 1) trace(this.top.strokes, this.onScreen(pts, seed, wobble));
  }

  loop(cx: number, cy: number, rx: number, ry: number, seed: number, shape: LoopShape = {}) {
    const q = this.onScreen(loopPoints(cx, cy, rx, ry, seed, shape), seed * 7, WOBBLE);
    if (shape.solid) this.solid(q, false);
    else trace(this.top.strokes, q);
  }

  outline(pts: Pt[], seed: number) {
    if (pts.length > 2) this.solid(this.onScreen(pts, seed, WOBBLE), true);
  }

  /** @param closed draw the line back to the start too; a loop leaves its overshooting end as it is */
  private solid(q: Pt[], closed: boolean) {
    const mask = new Path2D();
    trace(mask, q);
    mask.closePath();
    const layer: Layer = { mask, strokes: new Path2D(), dots: new Path2D() };
    trace(layer.strokes, q);
    if (closed) layer.strokes.closePath();
    this.layers.push(layer);
  }

  dot(u: number, v: number, r: number) {
    const x = this.x + u * this.sx, y = this.y + v * this.sy, rr = r * Math.abs(this.sx);
    this.top.dots.moveTo(x + rr, y);
    this.top.dots.arc(x, y, rr, 0, Math.PI * 2);
  }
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
