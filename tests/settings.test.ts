import { describe, expect, it } from 'vitest';
import { DEFAULTS, lengthsOffered, parseSettings } from '../src/settings';

describe('settings', () => {
  it('uses the defaults when nothing is saved or it is unreadable', () => {
    expect(parseSettings(null, false)).toEqual(DEFAULTS);
    expect(parseSettings('not json', false)).toEqual(DEFAULTS);
    expect(parseSettings('[]', false)).toEqual(DEFAULTS);
  });

  it('keeps valid values and replaces invalid ones', () => {
    expect(parseSettings('{"seconds":600,"dusk":false,"heavy":false}', false)).toEqual({ seconds: 600, dusk: false, heavy: false });
    expect(parseSettings('{"seconds":45,"dusk":"yes"}', false)).toEqual(DEFAULTS);
  });

  it('offers the 30 second demo only while developing', () => {
    expect(lengthsOffered(false).map(l => l.seconds)).toEqual([60, 180, 300, 600]);
    expect(lengthsOffered(true).map(l => l.seconds)).toEqual([30, 60, 180, 300, 600]);
    expect(parseSettings('{"seconds":30}', false).seconds).toBe(DEFAULTS.seconds);
    expect(parseSettings('{"seconds":30}', true).seconds).toBe(30);
  });
});
