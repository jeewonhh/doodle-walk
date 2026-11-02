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
  { seconds: 30, label: '30 sec (demo)' },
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

export type Heaviness = 'off' | 'gentle' | 'normal' | 'firm';
export const HEAVINESS_LEVELS: Heaviness[] = ['off', 'gentle', 'normal', 'firm'];

/** How scrolling feels at the very end of a session. Every level starts out feeling like `off`. */
const END_FEEL: Record<Heaviness, FeelParams> = {
  off: { drag: 1, decay: 0.955, maxV: 3 },
  gentle: { drag: 0.65, decay: 0.89, maxV: 1.8 },
  normal: { drag: 0.3, decay: 0.82, maxV: 0.6 },
  firm: { drag: 0.15, decay: 0.76, maxV: 0.35 },
};

export class WindDown {
  heaviness: Heaviness = 'normal';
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
    const p = this.eased(now), a = END_FEEL.off, b = END_FEEL[this.heaviness];
    return { drag: lerp(a.drag, b.drag, p), decay: lerp(a.decay, b.decay, p), maxV: lerp(a.maxV, b.maxV, p) };
  }

  isOver(now: number) { return this.progress(now) >= 1; }
}
