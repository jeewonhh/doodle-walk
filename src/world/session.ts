/**
 * The wind-down. Every walk ends at its time limit. On the way, scrolling can
 * get heavier and the page can fade toward dusk (both switchable in settings).
 * Both follow an eased curve, so the first part of a walk feels normal and the
 * change arrives late.
 *
 * Time only counts while the walk is on screen: the loop calls advance() with
 * the frame time, and doesn't while settings is open or the tab is hidden.
 */
import { clamp, lerp } from '../sketch/math';

export interface Feel {
  /** How much of a finger movement counts (1 = all of it). */
  drag: number;
  /** Momentum kept per 16 ms after a fling. */
  decay: number;
  /** Fastest fling, in px per ms. */
  maxV: number;
}

/** Scrolling at the start of every walk, and all along with heaviness off. */
export const LIGHT: Feel = { drag: 1, decay: 0.955, maxV: 3.2 };
/** Scrolling at the very end of a walk with heaviness on. */
export const HEAVY: Feel = { drag: 0.3, decay: 0.82, maxV: 0.6 };

export class Session {
  /** ms of walking so far. */
  elapsed = 0;

  constructor(public lengthMs: number) {}

  advance(dt: number) { this.elapsed += dt; }
  restart() { this.elapsed = 0; }

  /** 0 at the start, 1 when the walk is over. */
  get progress() { return clamp(this.elapsed / this.lengthMs, 0, 1); }

  /** Progress eased in, so the change arrives late. */
  get late() { return this.progress ** 2; }

  get over() { return this.progress >= 1; }

  /** How far the page has faded toward dusk, 0..1. */
  dusk(on: boolean) { return on ? this.late : 0; }

  feel(heavy: boolean): Feel {
    const t = heavy ? this.late : 0;
    return {
      drag: lerp(LIGHT.drag, HEAVY.drag, t),
      decay: lerp(LIGHT.decay, HEAVY.decay, t),
      maxV: lerp(LIGHT.maxV, HEAVY.maxV, t),
    };
  }
}
