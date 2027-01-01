import { describe, expect, it } from 'vitest';
import { DEFAULTS, KEY, isDark, lengthsOffered, parseSettings } from '../src/settings';

describe('settings', () => {
  it('uses the defaults when nothing is saved or it is unreadable', () => {
    expect(parseSettings(null, false)).toEqual(DEFAULTS);
    expect(parseSettings('not json', false)).toEqual(DEFAULTS);
    expect(parseSettings('[]', false)).toEqual(DEFAULTS);
  });

  it('keeps valid values and replaces invalid ones', () => {
    expect(parseSettings('{"seconds":600,"dusk":false,"heavy":false,"appearance":"dark"}', false))
      .toEqual({ seconds: 600, dusk: false, heavy: false, appearance: 'dark' });
    expect(parseSettings('{"seconds":45,"dusk":"yes","appearance":"purple"}', false)).toEqual(DEFAULTS);
  });

  it('follows the phone only when the appearance is system', () => {
    expect(isDark('system', true)).toBe(true);
    expect(isDark('system', false)).toBe(false);
    expect(isDark('light', true)).toBe(false);
    expect(isDark('dark', false)).toBe(true);
  });

  it('keeps the storage key the early script in index.html reads', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('index.html', 'utf8')).toContain(`localStorage.getItem('${KEY}')`);
  });

  it('offers the 30 second demo only while developing', () => {
    expect(lengthsOffered(false).map(l => l.seconds)).toEqual([60, 180, 300, 600]);
    expect(lengthsOffered(true).map(l => l.seconds)).toEqual([30, 60, 180, 300, 600]);
    expect(parseSettings('{"seconds":30}', false).seconds).toBe(DEFAULTS.seconds);
    expect(parseSettings('{"seconds":30}', true).seconds).toBe(30);
  });
});
