/**
 * The wind-down: every session gets heavier and duller until it ends.
 *
 * Product rule: the app satisfies the thumb habit, then lets it go.
 * Progress follows an ease-in curve so the first minutes feel normal and the
 * heaviness arrives late.
 */
import { ease, lerp } from '../garden/doodle';

export const SESSION_LENGTHS = [
  { seconds: 60, label: '1 min (demo)' },
  { seconds: 180, label: '3 min' },
  { seconds: 300, label: '5 min' },
] as const;

export interface FeelParams {
  /** How much of a finger movement counts (1 = all of it). */
  drag: number;
  /** Momentum kept per 16 ms frame after a fling. */
  decay: number;
  /** Max fling speed in dp per ms. */
  maxV: number;
}

export class WindDown {
  private startedAt: number;

  constructor(public lengthSec: number, now: number) {
    this.startedAt = now;
  }

  restart(now: number) { this.startedAt = now; }

  /** 0 at start, 1 when the session is over. */
  progress(now: number) {
    return Math.min(1, (now - this.startedAt) / (this.lengthSec * 1000));
  }

  /** Eased progress: what visuals and physics actually follow. */
  eased(now: number) { return ease(this.progress(now)); }

  feel(now: number): FeelParams {
    const p = this.eased(now);
    return { drag: lerp(1, 0.3, p), decay: lerp(0.955, 0.82, p), maxV: lerp(3, 0.6, p) };
  }

  isOver(now: number) { return this.progress(now) >= 1; }
}
