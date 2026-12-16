/**
 * The wind-down: every session ends at its time limit. On the way there it
 * gets heavier and fades toward dusk, both of which the user can tune or turn
 * off in settings.
 *
 * Progress follows an ease-in curve so the first minutes feel normal and the
 * heaviness arrives late.
 */
import { ease, lerp } from '../draw/doodle';

export const SESSION_LENGTHS = [
  { seconds: 60, label: '1 min' },
  { seconds: 180, label: '3 min' },
  { seconds: 300, label: '5 min' },
  { seconds: 600, label: '10 min' },
] as const;

export interface FeelParams {
  /** How much of a finger movement counts (1 = all of it). */
  drag: number;
  /** Momentum kept per 16 ms frame after a fling. */
  decay: number;
  /** Max fling speed in dp per ms. */
  maxV: number;
}

/** How scrolling feels all along with heaviness off, and at the start with it on. */
const LIGHT: FeelParams = { drag: 1, decay: 0.955, maxV: 3 };
/** How scrolling feels at the very end of a session with heaviness on. */
const HEAVY: FeelParams = { drag: 0.3, decay: 0.82, maxV: 0.6 };

export class WindDown {
  heavy = true;
  dusk = true;

  private startedAt: number;

  constructor(public lengthSec: number, now: number) {
    this.startedAt = now;
  }

  restart(now: number) { this.startedAt = now; }

  /** Push the start later, so time spent paused doesn't count. */
  shift(ms: number) { this.startedAt += ms; }

  /** 0 at start, 1 when the session is over. */
  progress(now: number) {
    return Math.min(1, (now - this.startedAt) / (this.lengthSec * 1000));
  }

  /** Eased progress: what visuals and physics actually follow. */
  eased(now: number) { return ease(this.progress(now)); }

  /** How far the visuals have faded toward dusk, 0..1. */
  duskLevel(now: number) { return this.dusk ? this.eased(now) : 0; }

  feel(now: number): FeelParams {
    const p = this.eased(now), a = LIGHT, b = this.heavy ? HEAVY : LIGHT;
    return { drag: lerp(a.drag, b.drag, p), decay: lerp(a.decay, b.decay, p), maxV: lerp(a.maxV, b.maxV, p) };
  }

  isOver(now: number) { return this.progress(now) >= 1; }
}
