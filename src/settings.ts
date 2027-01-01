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

/** Light or dark paper: following the phone, or always one of them. */
export const APPEARANCES = [
  { value: 'system', label: 'system' },
  { value: 'light', label: 'light' },
  { value: 'dark', label: 'dark' },
] as const;
export type Appearance = (typeof APPEARANCES)[number]['value'];

/** Whether the page is dark, for an appearance and whether the phone itself is set to dark. */
export const isDark = (a: Appearance, systemDark: boolean) => a === 'dark' || (a === 'system' && systemDark);

export interface Settings {
  /** How long a walk lasts. */
  seconds: number;
  /** Fade toward dusk as the walk goes on. Called "sunset" on the settings page. */
  dusk: boolean;
  /** Scrolling gets heavier near the end. */
  heavy: boolean;
  appearance: Appearance;
}

export const DEFAULTS: Settings = { seconds: 180, dusk: true, heavy: true, appearance: 'system' };
/** Also read by the small script at the top of index.html, which picks light or dark before anything is drawn. */
export const KEY = 'doodle-walk.settings';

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
    appearance: APPEARANCES.find(a => a.value === saved.appearance)?.value ?? DEFAULTS.appearance,
  };
}

// storage can be missing or throw (private windows, blocked site data); settings then last for this visit only
export function loadSettings(): Settings {
  try { return parseSettings(localStorage.getItem(KEY)); } catch { return { ...DEFAULTS }; }
}

export function saveSettings(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* see loadSettings */ }
}
