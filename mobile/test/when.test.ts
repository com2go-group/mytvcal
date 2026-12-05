import { describe, expect, it } from 'vitest';
import { countdown } from '../src/lib/when';

const NOW = new Date(2026, 11, 5, 9, 0, 0);
const dateOnly = (airdate: string) => ({ airsAt: null, airdate, timeKnown: false, aired: false });

describe('countdown for episodes without a clock time', () => {
  it('says Aired for a past date, not Today', () => {
    expect(countdown(dateOnly('2026-12-04'), NOW)).toBe('Aired');
  });
  it('says Today, Tomorrow and in N days', () => {
    expect(countdown(dateOnly('2026-12-05'), NOW)).toBe('Today');
    expect(countdown(dateOnly('2026-12-06'), NOW)).toBe('Tomorrow');
    expect(countdown(dateOnly('2026-12-11'), NOW)).toBe('in 6 days');
  });
});
