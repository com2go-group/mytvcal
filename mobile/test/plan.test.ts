import { describe, expect, it } from 'vitest';
import type { UpcomingItem } from '../src/api/types';
import { planNotifications } from '../src/lib/plan';

const now = new Date('2026-12-04T12:00:00Z');
const at = (h: number) => new Date(now.getTime() + h * 3_600_000).toISOString();

function item(over: Partial<UpcomingItem> & { id: number }): UpcomingItem {
  return {
    code: 'S01E01', season: 1, number: 1, title: 'Pilot', airdate: '2026-12-05', airsAt: at(24), timeKnown: true, runtime: 60,
    local: null, aired: false, moved: false,
    show: { id: 7, title: 'Show', imageUrl: null, network: null },
    following: { notify: 'before', leadMinutes: 60, calendar: 'none' },
    ...over,
  };
}

describe('planNotifications', () => {
  it('before: one reminder lead-time ahead', () => {
    const [p] = planNotifications([item({ id: 1 })], now);
    expect(p!.id).toBe('b-1');
    expect(p!.at.toISOString()).toBe(at(23));
  });
  it('after: one reminder when the episode should be over (airtime + runtime)', () => {
    const [p] = planNotifications([item({ id: 2, runtime: 45, following: { notify: 'after', leadMinutes: 60, calendar: 'none' } })], now);
    expect(p!.id).toBe('a-2');
    expect(p!.at.getTime()).toBe(new Date(at(24)).getTime() + 45 * 60_000);
  });
  it('both gives two; off gives none', () => {
    expect(planNotifications([item({ id: 3, following: { notify: 'both', leadMinutes: 15, calendar: 'none' } })], now)).toHaveLength(2);
    expect(planNotifications([item({ id: 4, following: { notify: 'off', leadMinutes: 15, calendar: 'none' } })], now)).toHaveLength(0);
  });
  it('skips reminders already in the past', () => {
    expect(planNotifications([item({ id: 5, airsAt: at(0.5) })], now)).toHaveLength(0); // 60 min lead -> 30 min ago
  });
  it('date-only episodes get one 09:00 reminder on the day', () => {
    const [p] = planNotifications([item({ id: 6, timeKnown: false, airsAt: null, airdate: '2026-12-18' })], now);
    expect(p!.id).toBe('d-6');
    expect([p!.at.getFullYear(), p!.at.getMonth(), p!.at.getDate(), p!.at.getHours()]).toEqual([2026, 11, 18, 9]);
  });
  it('sorts by time and respects the limit', () => {
    const items = [10, 5, 20].map((h, i) => item({ id: 100 + i, airsAt: at(h + 2) }));
    const out = planNotifications(items, now, 2);
    expect(out.map((o) => o.id)).toEqual(['b-101', 'b-100']);
  });
});
