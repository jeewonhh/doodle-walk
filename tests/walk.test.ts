import { describe, expect, it } from 'vitest';
import type { Pen } from '../src/sketch/pen';
import { catY, pond } from '../src/world/layout';
import { Session } from '../src/world/session';
import { ROLL_ODDS, Walk, fallHeight, pondDucks, rollsOff } from '../src/world/walk';

const noPen: Pen = { place() {}, warp() {}, line() {}, loop() {}, outline() {}, dot() {} };

function walkOf(ms = 60_000) {
  const w = new Walk(new Session(ms));
  w.resize(390, 800);
  return w;
}

describe('Walk', () => {
  it('ends at the time limit and stops moving', () => {
    const w = walkOf(1000);
    let ended = 0;
    for (let t = 0; t < 1100; t += 16) if (w.step(16)) ended++;
    expect(ended).toBe(1);
    expect(w.ended).toBe(true);
    const at = w.offset;
    w.move(500);
    expect(w.offset).toBe(at);
  });

  it('counts a cat once it has passed the top of the screen', () => {
    const w = walkOf();
    w.step(16);
    expect(w.catsMet).toBe(0);
    w.grab();
    w.move(catY(1));
    w.step(16);
    expect(w.catsMet).toBe(1);
  });

  it('never walks back past the start', () => {
    const w = walkOf();
    w.move(-300);
    expect(w.offset).toBe(0);
  });

  it('coasts after a fling, and slows down', () => {
    const w = walkOf();
    w.grab();
    w.letGo(2);
    w.step(16);
    const a = w.offset;
    w.step(16);
    expect(w.offset - a).toBeLessThan(a);
    expect(w.offset).toBeGreaterThan(0);
  });

  it('draws without throwing, frame after frame', () => {
    const w = walkOf();
    // far enough to pass several cats and the first pond
    for (let i = 0; i < 400; i++) { w.move(20); w.step(16); w.draw(noPen); }
    expect(w.metres).toBeGreaterThan(0);
  });

  it('picks the ducks by chance per walk, but keeps them all walk long', () => {
    expect(pondDucks(7, 1)).toEqual(pondDucks(7, 1));
    const seen = new Set(Array.from({ length: 60 }, (_, s) => JSON.stringify(pondDucks(s, 0))));
    expect(seen.size).toBeGreaterThan(5);
    for (let s = 0; s < 60; s++) {
      const d = pondDucks(s, 0);
      expect(d.ducklings).toBeGreaterThanOrEqual(0);
      expect(d.ducklings).toBeLessThanOrEqual(3);
      expect(d.poses.length).toBeLessThanOrEqual(2);
    }
  });

  it('ducks wiggle when tapped, and one on the bank leaves after a few taps', () => {
    // a walk whose second pond has someone on the bank
    const seed = Array.from({ length: 100 }, (_, s) => s).find(s => pondDucks(s, 1).poses.length > 0)!;
    const w = new Walk(new Session(60_000), seed);
    w.resize(390, 800);
    w.move(pond(1, 390).y - 400);
    w.step(16);
    w.draw(noPen);
    type T = { id: number; kind: string; leaves?: boolean; l: number; r: number; t: number; b: number };
    const ducks = () => ((w as unknown as { targets: T[] }).targets).filter(t => t.kind === 'duck');
    const tapOn = (t: T) => w.tap((t.l + t.r) / 2, (t.t + t.b) / 2);
    const swimmer = ducks().find(t => !t.leaves)!, onBank = ducks().find(t => t.leaves)!;
    expect(ducks().length).toBe(1 + pondDucks(seed, 1).ducklings + pondDucks(seed, 1).poses.length);

    for (let i = 0; i < 5; i++) { tapOn(ducks().find(t => t.id === swimmer.id)!); w.step(16); w.draw(noPen); }
    expect(ducks().some(t => t.id === swimmer.id)).toBe(true);

    for (let i = 0; i < 3; i++) { tapOn(ducks().find(t => t.id === onBank.id)!); w.step(16); w.draw(noPen); }
    expect(ducks().some(t => t.id === onBank.id)).toBe(false);
    for (let i = 0; i < 300; i++) { w.step(16); w.draw(noPen); }
  });

  it('rolls about one tree in ROLL_ODDS off, and the same tree the same way all walk', () => {
    let rolls = 0;
    for (let id = 0; id < 7000; id++) if (rollsOff(42, id)) rolls++;
    expect(rolls / 7000).toBeGreaterThan(0.8 / ROLL_ODDS);
    expect(rolls / 7000).toBeLessThan(1.2 / ROLL_ODDS);
    expect(rollsOff(42, 5)).toBe(rollsOff(42, 5));
  });

  it('drops apples to the ground and keeps them there', () => {
    expect(fallHeight(0, 50, true)).toBe(50);
    expect(fallHeight(10_000, 50, true)).toBe(0);
    expect(fallHeight(10_000, 50, false)).toBe(0);
  });
});
