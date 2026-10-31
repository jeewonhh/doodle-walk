/**
 * Garden state and per-frame logic, independent of React and Skia.
 *
 * One fixed scene: swiping does not move anything. Each swipe waters every
 * plant a little (growth persists between visits) and makes the plants rustle
 * in the direction of the thumb.
 */
import { Doodle, Pen, clamp, hash, lerp } from './doodle';
import { PLANTS, PlantName, basket, pot, rail, shelf } from './plants';
import { WindDown } from '../session/windDown';

type Spot = 'rail' | 'shelf' | 'floor';
interface Placement { id: number; kind: PlantName; spot: Spot; fx: number }

export const LAYOUT: Placement[] = [
  { id: 0, kind: 'vine', spot: 'rail', fx: 0.2 },
  { id: 1, kind: 'pearls', spot: 'rail', fx: 0.5 },
  { id: 2, kind: 'spider', spot: 'rail', fx: 0.8 },
  { id: 10, kind: 'sprout', spot: 'shelf', fx: 0.2 },
  { id: 11, kind: 'tulip', spot: 'shelf', fx: 0.5 },
  { id: 12, kind: 'cactus', spot: 'shelf', fx: 0.8 },
  { id: 20, kind: 'fern', spot: 'floor', fx: 0.2 },
  { id: 21, kind: 'tulip', spot: 'floor', fx: 0.52 },
  { id: 22, kind: 'sprout', spot: 'floor', fx: 0.82 },
];

/** Growth per plant id, 0..1. This is what gets saved. */
export type Growth = Record<number, number>;

/** How much growth one dp of swiping gives. Full size takes several visits. */
const WATER_PER_DP = 0.00006;

export class GardenEngine {
  growth: Growth = {};
  newLeaves = 0;
  ended = false;
  reduceMotion = false;

  private moved = 0;
  private rustle = 0;
  private vel = 0;
  private dragging = false;
  private lastBoilAt = 0;

  readonly doodle: Doodle;

  constructor(pen: Pen, public session: WindDown) {
    this.doodle = new Doodle(pen);
  }

  growthOf(id: number) {
    return this.growth[id] ?? 0.08 + hash(id * 9.1) * 0.14;
  }

  // ---------- input ----------
  beginDrag() { if (!this.ended) { this.dragging = true; this.vel = 0; } }

  /** Finger moved by dy dp (positive = up). */
  drag(dy: number, now: number) {
    if (this.ended) return;
    this.feel(dy * this.session.feel(now).drag);
  }

  /** Finger lifted with velocity vy in dp/ms (positive = up). */
  release(vy: number, now: number) {
    this.dragging = false;
    if (this.ended) return;
    const P = this.session.feel(now);
    this.vel = Math.max(-P.maxV, Math.min(P.maxV, vy * P.drag));
  }

  private feel(d: number) {
    this.moved += Math.abs(d);
    this.rustle = Math.max(-14, Math.min(14, this.rustle - d * 0.06));
  }

  // ---------- frame ----------
  /** Advance one frame. Returns true when the session just ended. */
  step(now: number): boolean {
    const P = this.session.feel(now);
    if (!this.dragging && Math.abs(this.vel) > 0.01) { this.feel(this.vel * 16); this.vel *= P.decay; }

    if (!this.reduceMotion && now - this.lastBoilAt > lerp(280, 650, this.session.progress(now))) {
      this.doodle.boil = (this.doodle.boil + 1) % 3;
      this.lastBoilAt = now;
    }

    const water = this.moved * WATER_PER_DP * (1 - 0.7 * this.session.eased(now));
    this.moved = 0;
    this.rustle *= 0.92;

    if (!this.ended && water > 0) {
      for (const it of LAYOUT) {
        const g = this.growthOf(it.id);
        if (g >= 1) continue;
        const ng = Math.min(1, g + water * (0.7 + hash(it.id) * 0.6));
        const L = PLANTS[it.kind].leaves;
        this.newLeaves += Math.floor(ng * L) - Math.floor(g * L);
        this.growth[it.id] = ng;
      }
    }

    if (!this.ended && this.session.isOver(now)) {
      this.ended = true; this.vel = 0; this.dragging = false;
      return true;
    }
    return false;
  }

  restart(now: number) {
    this.session.restart(now);
    this.ended = false;
  }

  /** Draw the whole scene into the pen for a W×H canvas (dp). */
  draw(W: number, H: number, now: number) {
    const d = this.doodle, ep = this.session.eased(now);
    const swayAmp = this.reduceMotion ? 0 : lerp(4, 1.5, ep);
    const swaySp = lerp(0.0009, 0.0004, ep);

    const railY = 66, shelfY = Math.round(H * 0.6), floorY = H - 26;
    rail(d, W, railY, 7);
    shelf(d, W, shelfY, 13);
    d.line([[0, floorY], [W * 0.5, floorY + 1.5], [W, floorY]], 21);

    for (const it of LAYOUT) {
      const x = 22 + it.fx * (W - 44);
      const g = this.growthOf(it.id);
      const s = Math.sin(now * swaySp + it.id) * swayAmp + (this.reduceMotion ? 0 : this.rustle * (0.7 + hash(it.id + 3) * 0.6));
      const plant = PLANTS[it.kind];
      if (it.spot === 'rail') {
        const by = basket(d, x, railY + 2, it.id * 3);
        // keep hanging plants clear of the shelf on short screens
        plant.draw(d, x, by, g * clamp((shelfY - 150 - by) / 150, 0.3, 1), s, it.id * 13);
      } else {
        const base = it.spot === 'shelf' ? shelfY : floorY;
        const soil = pot(d, x, base, it.spot === 'floor' ? 46 : 36, it.id * 3);
        plant.draw(d, x, soil, g, s, it.id * 13);
      }
    }
  }
}
