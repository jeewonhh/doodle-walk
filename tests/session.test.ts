import { describe, expect, it } from 'vitest';
import { HEAVY, LIGHT, Session } from '../src/world/session';

describe('Session (the wind-down)', () => {
  it('ends exactly at its time limit', () => {
    const s = new Session(60_000);
    s.advance(59_999);
    expect(s.over).toBe(false);
    s.advance(1);
    expect(s.over).toBe(true);
  });

  it('feels light at the start and heavy at the end, with heaviness on', () => {
    const s = new Session(1000);
    expect(s.feel(true)).toEqual(LIGHT);
    s.advance(1000);
    expect(s.feel(true)).toEqual(HEAVY);
  });

  it('stays light all along with heaviness off, but still ends', () => {
    const s = new Session(1000);
    s.advance(1000);
    expect(s.feel(false)).toEqual(LIGHT);
    expect(s.over).toBe(true);
  });

  it('arrives late: halfway through, the change is only a quarter done', () => {
    const s = new Session(1000);
    s.advance(500);
    expect(s.dusk(true)).toBeCloseTo(0.25);
    expect(s.dusk(false)).toBe(0);
  });
});
