import { describe, expect, it } from 'vitest';
import type { UpcomingItem } from '../src/api/types';
import { todayItems } from '../src/lib/today';

const NOW = new Date(2026, 11, 5, 14, 0, 0); // 5 Dec 2026, 14:00 local

const ep = (id: number, title: string, at: Date | null, o: Partial<UpcomingItem> = {}): UpcomingItem => ({
  id, code: 'S01E01', season: 1, number: 1, title: 'x', airdate: '2026-12-05', airsAt: at ? at.toISOString() : null,
  timeKnown: at !== null, runtime: 60, local: null, aired: at ? at.getTime() <= NOW.getTime() : false,
  show: { id, title, imageUrl: null, network: null }, following: { notify: 'before', leadMinutes: 60, calendar: 'none' }, moved: false, ...o,
});

describe('todayItems', () => {
  it('keeps only today, split into aired and still to come, ordered by time', () => {
    const items = [
      ep(1, 'Late', new Date(2026, 11, 5, 22, 0)),
      ep(2, 'Morning', new Date(2026, 11, 5, 9, 0)),
      ep(3, 'Evening', new Date(2026, 11, 5, 19, 30)),
      ep(4, 'Yesterday', new Date(2026, 11, 4, 22, 0)),
      ep(5, 'Tomorrow', new Date(2026, 11, 6, 1, 0)),
    ];
    const g = todayItems(items, NOW);
    expect(g.earlier.map((e) => e.show.title)).toEqual(['Morning']);
    expect(g.later.map((e) => e.show.title)).toEqual(['Evening', 'Late']);
  });

  it('puts date-only episodes last in "still to come"', () => {
    const g = todayItems([ep(1, 'Streamer', null), ep(2, 'Timed', new Date(2026, 11, 5, 20, 0))], NOW);
    expect(g.later.map((e) => e.show.title)).toEqual(['Timed', 'Streamer']);
  });

  it('is empty on a quiet day', () => {
    expect(todayItems([], NOW)).toEqual({ later: [], earlier: [] });
  });
});
