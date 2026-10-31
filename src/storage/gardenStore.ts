/** Saves garden growth and settings on the device. Nothing leaves the phone. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Growth } from '../garden/engine';

const GROWTH_KEY = 'garden.growth.v1';
const LENGTH_KEY = 'session.lengthSec.v1';

export async function loadGrowth(): Promise<Growth> {
  try {
    const raw = await AsyncStorage.getItem(GROWTH_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveGrowth(g: Growth) {
  try { await AsyncStorage.setItem(GROWTH_KEY, JSON.stringify(g)); } catch {}
}

export async function loadSessionLength(fallback: number): Promise<number> {
  try { const v = Number(await AsyncStorage.getItem(LENGTH_KEY)); return v > 0 ? v : fallback; } catch { return fallback; }
}

export async function saveSessionLength(sec: number) {
  try { await AsyncStorage.setItem(LENGTH_KEY, String(sec)); } catch {}
}
