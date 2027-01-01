/**
 * Deterministic 0..1 from any list of numbers. The same input always gives the
 * same output, so a drawing looks identical every frame. Never use Math.random()
 * for anything that is drawn.
 */
export function hash(...ns: number[]): number {
  let h = 0x811c9dc5 | 0;
  for (const n of ns) {
    h = Math.imul(h ^ (Math.round(n * 997) | 0), 0x01000193);
    h ^= h >>> 13;
    h = Math.imul(h, 0x5bd1e995);
    h ^= h >>> 15;
  }
  return (h >>> 0) / 4294967296;
}

/** Exact at both ends: lerp(a, b, 0) is a and lerp(a, b, 1) is b. */
export const lerp = (a: number, b: number, t: number) => a * (1 - t) + b * t;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
