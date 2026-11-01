/** Settings kept on the device. Nothing leaves the phone. */
import AsyncStorage from '@react-native-async-storage/async-storage';

const LENGTH_KEY = 'session.lengthSec.v1';

export async function loadSessionLength(fallback: number): Promise<number> {
  const v = Number(await AsyncStorage.getItem(LENGTH_KEY));
  return v > 0 ? v : fallback;
}

export const saveSessionLength = (sec: number) => AsyncStorage.setItem(LENGTH_KEY, String(sec));
