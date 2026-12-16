/** User settings, kept on the device. Nothing leaves the phone. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { SESSION_LENGTHS } from '../session/windDown';

export interface Settings {
  lengthSec: number;
  dusk: boolean;
  heavy: boolean;
}

const DEFAULTS: Settings = { lengthSec: 180, dusk: true, heavy: true };
const KEY = 'settings.v1';

/** Saved settings, upgraded from older versions (heaviness levels, the 30 s demo length, drawing style). */
function parse(raw: string | null): Settings {
  const saved = raw ? JSON.parse(raw) : {};
  const lengthSec = SESSION_LENGTHS.some(l => l.seconds === saved.lengthSec) ? saved.lengthSec : DEFAULTS.lengthSec;
  const dusk = typeof saved.dusk === 'boolean' ? saved.dusk : DEFAULTS.dusk;
  const heavy = typeof saved.heavy === 'boolean' ? saved.heavy
    : typeof saved.heaviness === 'string' ? saved.heaviness !== 'off' : DEFAULTS.heavy;
  return { lengthSec, dusk, heavy };
}

interface SettingsCtx {
  settings: Settings;
  update(patch: Partial<Settings>): void;
  /** Bumped by newWalk(). The walk screen starts a new walk when it changes. */
  walkId: number;
  newWalk(): void;
}

const Ctx = createContext<SettingsCtx | null>(null);

/** Renders nothing until the saved settings are loaded. */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [walkId, setWalkId] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => setSettings(parse(raw)), () => setSettings(DEFAULTS));
  }, []);

  if (!settings) return null;

  const update = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next));
  };

  return (
    <Ctx.Provider value={{ settings, update, walkId, newWalk: () => setWalkId(w => w + 1) }}>
      {children}
    </Ctx.Provider>
  );
}

export const useSettings = () => useContext(Ctx)!;
