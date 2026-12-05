import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-store-review', () => ({ isAvailableAsync: async () => true, requestReview: async () => undefined }));
vi.mock('../src/lib/storage', () => ({ getJSON: async (_k: string, f: unknown) => f, setJSON: async () => undefined, AsyncStorage: {} }));

import { RATE_DEFAULT, shouldAskForRating, withToday } from '../src/lib/rate';

const days = (n: number) => Array.from({ length: n }, (_, i) => `2026-12-0${i + 1}`);
const NOW = new Date(2026, 11, 5);

describe('rating prompt rules', () => {
  it('counts each day once', () => {
    const a = withToday(RATE_DEFAULT, NOW);
    expect(withToday(a, NOW).openDays).toEqual(['2026-12-05']);
  });
  it('waits for 3 days of use and 2 followed shows', () => {
    expect(shouldAskForRating({ openDays: days(2), lastAskedAt: null }, 5, NOW)).toBe(false);
    expect(shouldAskForRating({ openDays: days(3), lastAskedAt: null }, 1, NOW)).toBe(false);
    expect(shouldAskForRating({ openDays: days(3), lastAskedAt: null }, 2, NOW)).toBe(true);
  });
  it('never asks twice within 90 days', () => {
    const day = 86_400_000;
    expect(shouldAskForRating({ openDays: days(5), lastAskedAt: NOW.getTime() - 30 * day }, 5, NOW)).toBe(false);
    expect(shouldAskForRating({ openDays: days(5), lastAskedAt: NOW.getTime() - 91 * day }, 5, NOW)).toBe(true);
  });
});
