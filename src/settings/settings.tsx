/** User settings, kept on the device. Nothing leaves the phone. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import type { Heaviness } from '../session/windDown';

export interface Settings {
  lengthSec: number;
  dusk: boolean;
  heaviness: Heaviness;
  style: 'clean' | 'sketchy';
}

const DEFAULTS: Settings = { lengthSec: 180, dusk: true, heaviness: 'normal', style: 'clean' };
const KEY = 'settings.v1';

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
    AsyncStorage.getItem(KEY).then(raw => setSettings({ ...DEFAULTS, ...(raw ? JSON.parse(raw) : {}) }));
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
