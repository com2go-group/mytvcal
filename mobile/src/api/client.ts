import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://api.mytvcal.app').replace(/\/$/, '');

const KEY = 'mytvcal.device';
interface Credentials {
  deviceId: string;
  token: string;
  feedUrl: string;
}

let cached: Credentials | null = null;
let registering: Promise<Credentials> | null = null;

export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

async function load(): Promise<Credentials | null> {
  try {
    if (Platform.OS === 'web') {
      const v = globalThis.localStorage?.getItem(KEY);
      return v ? (JSON.parse(v) as Credentials) : null;
    }
    const v = await SecureStore.getItemAsync(KEY);
    return v ? (JSON.parse(v) as Credentials) : null;
  } catch {
    return null;
  }
}

async function save(c: Credentials): Promise<void> {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, JSON.stringify(c));
    else await SecureStore.setItemAsync(KEY, JSON.stringify(c));
  } catch {
    /* kept in memory for this session */
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function raw(path: string, init: RequestInit & { token?: string } = {}) {
  const { token, ...rest } = init;
  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      ...(rest.body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(rest.headers as Record<string, string> | undefined),
    },
  });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body?.message ?? `Request failed (${res.status})`);
  return body;
}

/** One anonymous account per install, created on first use and kept in secure storage. */
export async function credentials(): Promise<Credentials> {
  if (cached) return cached;
  registering ??= (async () => {
    const stored = await load();
    if (stored) return (cached = stored);
    const fresh = (await raw('/v1/devices', {
      method: 'POST',
      body: JSON.stringify({ timezone: deviceTimeZone(), platform: Platform.OS === 'web' ? 'web' : Platform.OS }),
    })) as Credentials;
    await save(fresh);
    return (cached = fresh);
  })().finally(() => {
    registering = null;
  });
  return registering;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const c = await credentials();
  return (await raw(path, { ...init, token: c.token })) as T;
}

/** Deletes this install's data on the server, then forgets the credentials so the app starts fresh. */
export async function deleteMyData(): Promise<void> {
  await api('/v1/me', { method: 'DELETE' });
  cached = null;
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.removeItem(KEY);
    else await SecureStore.deleteItemAsync(KEY);
  } catch {
    /* ignore */
  }
}

/** Keeps the server's idea of our time zone current (travel, daylight saving). */
export async function syncTimeZone(): Promise<void> {
  await api('/v1/me', { method: 'PATCH', body: JSON.stringify({ timezone: deviceTimeZone() }) }).catch(() => undefined);
}
