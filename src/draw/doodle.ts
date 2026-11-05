/**
 * Hand-drawn ("doodle") drawing primitives.
 *
 * Renderer-agnostic: everything is drawn through a `Pen`. `SvgPen` turns
 * strokes and dots into SVG path strings that Skia draws in one call per layer.
 *
 * The wobble is a small deterministic jitter per point. It never changes
 * between frames, so lines look hand-drawn but hold still.
 */

export type Pt = [number, number];

export interface Pen {
  stroke(pts: Pt[]): void;
  dot(x: number, y: number, r: number): void;
}

/** Deterministic pseudo-random in [0, 1). Same input, same output. */
export const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => t * t;

export class Doodle {
  /** Jitter amplitude in dp. */
  amp = 1;
  /** Sketchy loops overshoot, spiral and get lumpy, and scenery adds scribbled details. Off for a cleaner look. */
  sketchy = true;

  constructor(public pen: Pen) {}

  private j(k: number) {
    return (hash(k * 13.37) - 0.5) * 2 * this.amp;
  }

  /** A wobbly pencil line through the points. */
  line(pts: Pt[], seed: number) {
    this.pen.stroke(pts.map((p, i) => [p[0] + this.j(seed + i), p[1] + this.j(seed + i + 0.5)] as Pt));
  }

  /** Points of a hand-drawn ellipse. Sketchy ones overshoot their start; clean ones close exactly. */
  loopPts(cx: number, cy: number, rx: number, ry: number, seed: number, turns = 1.15, bump = 0.08): Pt[] {
    if (!this.sketchy) { turns = 1; bump *= 0.25; }
    const pts: Pt[] = [], n = this.sketchy ? 26 : 40, rot = hash(seed) * 6, spiral = this.sketchy ? 0.002 : 0;
    for (let i = 0; i <= n * turns; i++) {
      const a = (i / n) * Math.PI * 2 + rot;
      const k = 1 + bump * Math.sin(a * 3 + seed) + i * spiral;
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    return pts;
  }

  loop(cx: number, cy: number, rx: number, ry: number, seed: number, turns?: number, bump?: number) {
    this.line(this.loopPts(cx, cy, rx, ry, seed, turns, bump), seed * 7);
  }
}

/** Collects strokes and dots as SVG path data, one string list per layer. */
export class SvgPen implements Pen {
  ink: string[] = [];
  dots: string[] = [];

  reset() { this.ink.length = 0; this.dots.length = 0; }

  stroke(pts: Pt[]) {
    if (pts.length < 2) return;
    let s = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (let i = 1; i < pts.length; i++) s += 'L' + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1);
    this.ink.push(s);
  }

  dot(x: number, y: number, r: number) {
    const R = r.toFixed(2), D = (2 * r).toFixed(2);
    this.dots.push(`M${(x - r).toFixed(1)} ${y.toFixed(1)}a${R} ${R} 0 1 0 ${D} 0a${R} ${R} 0 1 0 -${D} 0Z`);
  }
}
