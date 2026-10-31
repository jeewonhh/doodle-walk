/**
 * Hand-drawn ("doodle") drawing primitives.
 *
 * Renderer-agnostic: everything is drawn through a `Pen`, which collects
 * strokes and fills. `SvgPen` turns them into SVG path strings that Skia
 * draws in one call per layer (see GardenScreen).
 *
 * The wobble comes from `boil`: every point gets a small deterministic jitter
 * that changes a few times per second, like hand-drawn animation "line boil".
 */

export type Pt = [number, number];
export type FillKind = 'leaf' | 'clay';

export interface Pen {
  stroke(pts: Pt[]): void;
  fill(pts: Pt[], kind: FillKind): void;
}

/** Deterministic pseudo-random in [0, 1). Same input, same output. */
export const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Progress of `g` within the stage [a, b], clamped to 0..1. */
export const part = (g: number, a: number, b: number) => clamp((g - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => t * t;

export class Doodle {
  /** Changes a few times per second to make lines wobble. 0..2 */
  boil = 0;
  /** Jitter amplitude in dp. */
  amp = 1;

  constructor(public pen: Pen) {}

  private j(k: number) {
    return (hash(k * 13.37 + this.boil * 101.3) - 0.5) * 2 * this.amp;
  }

  /** A wobbly pencil line through the points. */
  line(pts: Pt[], seed: number) {
    this.pen.stroke(pts.map((p, i) => [p[0] + this.j(seed + i), p[1] + this.j(seed + i + 0.5)] as Pt));
  }

  /** A watercolour wash (no jitter) under a wobbly closed outline. */
  shape(pts: Pt[], seed: number, fill?: FillKind) {
    if (fill) this.pen.fill(pts, fill);
    this.line([...pts, pts[0]], seed);
  }

  loopPts(cx: number, cy: number, rx: number, ry: number, seed: number, n = 22): Pt[] {
    const pts: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = 1 + 0.06 * Math.sin(a * 3 + seed);
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    return pts;
  }

  /** A leaf from (x, y) pointing at angle `ang`. */
  leaf(x: number, y: number, ang: number, len: number, seed: number, wid = 0.42) {
    if (len < 1.5) return;
    const n = 10, ca = Math.cos(ang), sa = Math.sin(ang);
    const local: Pt[] = [];
    for (let i = 0; i <= n; i++) { const u = i / n; local.push([u * len, -Math.sin(u * Math.PI) * len * wid]); }
    for (let i = n - 1; i > 0; i--) { const u = i / n; local.push([u * len, Math.sin(u * Math.PI) * len * wid]); }
    const world = local.map(([u, v]) => [x + u * ca - v * sa, y + u * sa + v * ca] as Pt);
    this.shape(world, seed, 'leaf');
    if (len > 9) this.line([[x, y], [x + len * 0.7 * ca, y + len * 0.7 * sa]], seed + 3);
  }
}

/**
 * Collects strokes and fills as SVG path data, one string per layer.
 * Fill polygons are normalised to the same winding so overlapping washes
 * merge instead of cutting holes in each other.
 */
export class SvgPen implements Pen {
  ink: string[] = [];
  leaf: string[] = [];
  clay: string[] = [];

  reset() { this.ink.length = 0; this.leaf.length = 0; this.clay.length = 0; }

  private static d(pts: Pt[], close: boolean) {
    let s = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (let i = 1; i < pts.length; i++) s += 'L' + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1);
    return close ? s + 'Z' : s;
  }

  stroke(pts: Pt[]) { if (pts.length > 1) this.ink.push(SvgPen.d(pts, false)); }

  fill(pts: Pt[], kind: FillKind) {
    if (pts.length < 3) return;
    let area = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      area += a[0] * b[1] - b[0] * a[1];
    }
    const p = area < 0 ? [...pts].reverse() : pts;
    (kind === 'leaf' ? this.leaf : this.clay).push(SvgPen.d(p, true));
  }
}
