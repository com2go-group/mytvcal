import * as StoreReview from 'expo-store-review';
import { getJSON, setJSON } from './storage';

export interface RateState {
  /** Distinct local days the app was opened (YYYY-MM-DD), newest last, capped. */
  openDays: string[];
  lastAskedAt: number | null;
}
export const RATE_DEFAULT: RateState = { openDays: [], lastAskedAt: null };
const KEY = 'mytvcal.rate';
const NINETY_DAYS = 90 * 86_400_000;

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Pure: records today as an open day. */
export function withToday(state: RateState, now = new Date()): RateState {
  const k = dayKey(now);
  return state.openDays.includes(k) ? state : { ...state, openDays: [...state.openDays, k].slice(-30) };
}

/** Pure: ask only people who clearly use the app (3+ days, 2+ shows), and never more than once per 90 days. */
export function shouldAskForRating(state: RateState, followCount: number, now = new Date()): boolean {
  if (state.openDays.length < 3 || followCount < 2) return false;
  return state.lastAskedAt === null || now.getTime() - state.lastAskedAt > NINETY_DAYS;
}

export async function recordOpen(): Promise<RateState> {
  const next = withToday(await getJSON(KEY, RATE_DEFAULT));
  await setJSON(KEY, next);
  return next;
}

/** Shows Apple's / Google's in-app rating sheet when the rules above allow it. The OS may still decide not to show it. */
export async function maybeAskForRating(followCount: number): Promise<void> {
  try {
    const state = await getJSON(KEY, RATE_DEFAULT);
    if (!shouldAskForRating(state, followCount)) return;
    if (!(await StoreReview.isAvailableAsync())) return;
    await setJSON(KEY, { ...state, lastAskedAt: Date.now() });
    await StoreReview.requestReview();
  } catch {
    /* never get in the way of the app */
  }
}
