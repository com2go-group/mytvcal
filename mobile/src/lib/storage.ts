import AsyncStorage from '@react-native-async-storage/async-storage';

/** Small JSON helpers over AsyncStorage. Storage can fail (full disk, private mode), so nothing here ever throws. */
export async function getJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const v = await AsyncStorage.getItem(key);
    return v ? ({ ...((typeof fallback === 'object' && fallback) || {}), ...(JSON.parse(v) as object) } as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function setJSON(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export async function removeKey(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export { AsyncStorage };
