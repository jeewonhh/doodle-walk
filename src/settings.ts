/** User settings. Kept in this browser only; nothing leaves the device. */

/** Walk lengths. The demo one is only offered while developing. There is deliberately no "no limit". */
export const LENGTHS: readonly { seconds: number; label: string; demo?: true }[] = [
  { seconds: 30, label: '30 sec (demo)', demo: true },
  { seconds: 60, label: '1 min' },
  { seconds: 180, label: '3 min' },
  { seconds: 300, label: '5 min' },
  { seconds: 600, label: '10 min' },
];

export const lengthsOffered = (dev: boolean) => LENGTHS.filter(l => dev || !l.demo);

export interface Settings {
  /** How long a walk lasts. */
  seconds: number;
  /** Fade toward dusk as the walk goes on. Called "sunset" on the settings page. */
  dusk: boolean;
  /** Scrolling gets heavier near the end. */
  heavy: boolean;
}

export const DEFAULTS: Settings = { seconds: 180, dusk: true, heavy: true };
const KEY = 'doodle-walk.settings';

/** Reads saved settings, falling back to the defaults for anything missing, broken or not offered. */
export function parseSettings(raw: string | null, dev = import.meta.env.DEV): Settings {
  let saved: Record<string, unknown> = {};
  try {
    const v: unknown = raw ? JSON.parse(raw) : {};
    if (v && typeof v === 'object') saved = v as Record<string, unknown>;
  } catch { /* unreadable: use the defaults */ }
  const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
  return {
    seconds: lengthsOffered(dev).some(l => l.seconds === saved.seconds) ? (saved.seconds as number) : DEFAULTS.seconds,
    dusk: bool(saved.dusk, DEFAULTS.dusk),
    heavy: bool(saved.heavy, DEFAULTS.heavy),
  };
}

// storage can be missing or throw (private windows, blocked site data); settings then last for this visit only
export function loadSettings(): Settings {
  try { return parseSettings(localStorage.getItem(KEY)); } catch { return { ...DEFAULTS }; }
}

export function saveSettings(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* see loadSettings */ }
}
