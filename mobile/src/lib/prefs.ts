import { useEffect, useState } from 'react';
import type { CalendarMode, NotifyMode } from '../api/types';
import { getJSON, setJSON } from './storage';

/** Defaults used when you follow a new show. Each show can still be changed on its own page. */
export interface Prefs {
  notify: NotifyMode;
  leadMinutes: number;
  calendar: CalendarMode;
}
export const DEFAULT_PREFS: Prefs = { notify: 'before', leadMinutes: 60, calendar: 'next' };
const KEY = 'mytvcal.prefs';

let current: Prefs = DEFAULT_PREFS;
let loaded: Promise<void> | null = null;
const listeners = new Set<(p: Prefs) => void>();

const load = () =>
  (loaded ??= getJSON(KEY, DEFAULT_PREFS).then((p) => {
    current = p;
    listeners.forEach((l) => l(p));
  }));

export async function updatePrefs(patch: Partial<Prefs>): Promise<void> {
  current = { ...current, ...patch };
  listeners.forEach((l) => l(current));
  await setJSON(KEY, current);
}

export async function resetPrefs(): Promise<void> {
  await updatePrefs(DEFAULT_PREFS);
}

export function usePrefs(): Prefs {
  const [p, setP] = useState(current);
  useEffect(() => {
    listeners.add(setP);
    void load();
    setP(current);
    return () => void listeners.delete(setP);
  }, []);
  return p;
}
