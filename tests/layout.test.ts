import { describe, expect, it } from 'vitest';
import {
  CAT_BOX, CAT_EVERY, boxOf, catSide, catX, catY, catsBetween, catsUpTo, centre, halfWidth, pond, pondsBetween,
  spotsBetween,
} from '../src/world/layout';

const W = 390;

describe('layout', () => {
  it('puts the same things in the same places, however the path is sliced', () => {
    const whole = spotsBetween(0, 4000, W);
    const parts = [...spotsBetween(0, 1999.5, W), ...spotsBetween(2000, 4000, W)];
    expect(parts.map(s => s.id).sort()).toEqual(whole.map(s => s.id).sort());
    expect(spotsBetween(0, 4000, W)).toEqual(whole);
  });

  it('keeps scenery off the path', () => {
    for (const s of spotsBetween(0, 20_000, W)) expect(Math.abs(s.x - centre(s.y, W))).toBeGreaterThan(halfWidth(W));
  });

  it('has a forest lane of trees only, out toward the edges', () => {
    const far = spotsBetween(0, 20_000, W).filter(s => s.lane === 1);
    expect(far.length).toBeGreaterThan(50);
    for (const s of far) expect(['tree', 'apple', 'pine']).toContain(s.kind);
  });

  it('seats a cat every 1100 px, alternating sides', () => {
    const ks = catsBetween(0, 10_000);
    ks.slice(1).forEach((k, i) => {
      expect(catY(k) - catY(ks[i])).toBe(CAT_EVERY);
      expect(catSide(k)).toBe(-catSide(ks[i]));
    });
    expect(catsUpTo(catY(3))).toBe(3);
    expect(catsUpTo(catY(3) - 1)).toBe(2);
  });

  it('never stands scenery on top of a cat', () => {
    for (const k of catsBetween(0, 30_000)) {
      const x = catX(k, W), y = catY(k);
      const onCat = spotsBetween(y - 200, y + 200, W).filter(s => {
        const b = boxOf(s);
        return s.side === catSide(k) && b.r > x + CAT_BOX[0] && b.l < x + CAT_BOX[1] && b.b > y + CAT_BOX[2] && b.t < y + CAT_BOX[3];
      });
      expect(onCat).toEqual([]);
    }
  });

  it('puts ponds beside the path, clear of it, with nothing standing in them', () => {
    const ponds = pondsBetween(0, 100_000, W);
    expect(ponds.length).toBeGreaterThan(5);
    for (const p of ponds) {
      for (let dy = -p.ry; dy <= p.ry; dy += 5) {
        expect(Math.abs(p.cx - centre(p.y + dy, W)) - p.rx).toBeGreaterThan(halfWidth(W));
      }
      const inPond = spotsBetween(p.y - 80, p.y + 80, W).filter(s => {
        const b = boxOf(s);
        return s.side === p.side && b.r > p.cx - p.rx && b.l < p.cx + p.rx && b.b > p.y - p.ry && b.t < p.y + p.ry;
      });
      expect(inPond).toEqual([]);
    }
  });

  it('keeps ponds halfway between cats', () => {
    const p = pond(0, W);
    expect(p.y - catY(5)).toBe(CAT_EVERY / 2);
  });
});
