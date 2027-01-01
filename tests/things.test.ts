import { describe, expect, it } from 'vitest';

// record how low the drawing reaches, in place of the canvas
let lowest = -Infinity;
const reach = (_x: number, y: number) => { lowest = Math.max(lowest, y); };
(globalThis as { Path2D?: unknown }).Path2D = class { moveTo = reach; lineTo = reach; closePath() {} arc() {} };

describe('a tree that leaves', () => {
  it('never dips into the ground while it rolls up, rolls off and walks away', async () => {
    const { Pencil } = await import('../src/sketch/pen');
    const { leaving } = await import('../src/world/things');
    const lowAt = (kind: 'tree' | 'apple' | 'pine' | 'bush', t: number) => {
      lowest = -Infinity;
      leaving(new Pencil(), kind, 0, 0, 1, 0, 123, t, 0, false, 1, true);
      return lowest;
    };
    for (const kind of ['tree', 'apple', 'pine', 'bush'] as const) {
      const standing = lowAt(kind, 0);
      for (let t = 0; t < 3000; t += 10) expect(lowAt(kind, t)).toBeLessThanOrEqual(standing + 0.5);
    }
  });
});
