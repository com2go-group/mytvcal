import { describe, expect, it } from 'vitest';
import type { UpcomingItem } from '../src/api/types';
import { buildWidgetTimeline } from '../src/lib/widgetTimeline';

const NOW = new Date(2026, 11, 5, 18, 0, 0);
const at = (h: number, m = 0, d = 5) => new Date(2026, 11, d, h, m);
const ep = (id: number, title: string, when: Date | null, o: Partial<UpcomingItem> = {}): UpcomingItem => ({
  id, code: `S01E0${id}`, season: 1, number: id, title: 'x', airdate: '2026-12-05', airsAt: when ? when.toISOString() : null,
  timeKnown: when !== null, runtime: 60, local: null, aired: when ? when.getTime() <= NOW.getTime() : false,
  show: { id, title, imageUrl: null, network: null }, following: { notify: 'before', leadMinutes: 60, calendar: 'none' }, moved: false, ...o,
});

describe('buildWidgetTimeline', () => {
  it('shows what is next and drops each episode once it has finished', () => {
    const t = buildWidgetTimeline([ep(1, 'Past', at(9)), ep(2, 'Tonight', at(20)), ep(3, 'Tomorrow', at(21, 0, 6))], NOW);
    expect(t[0]!.props.items.map((i) => i.show)).toEqual(['Tonight', 'Tomorrow']);
    // when "Tonight" ends (21:00) the widget moves on by itself
    const after = t.find((e) => e.date.getTime() === at(21).getTime())!;
    expect(after.props.items.map((i) => i.show)).toEqual(['Tomorrow']);
  });

  it('leaves out an episode that has already started', () => {
    const t = buildWidgetTimeline([ep(1, 'Live', at(17, 30), { aired: true })], NOW);
    // the widget only lists what has not started yet
    expect(t[0]!.props.items).toEqual([]);
  });

  it('lists date-only episodes with no clock time', () => {
    const t = buildWidgetTimeline([ep(1, 'Streamer', null, { airdate: '2026-12-08' })], NOW);
    expect(t[0]!.props.items[0]).toMatchObject({ show: 'Streamer', at: null });
    expect(t).toHaveLength(1);
  });

  it('is empty when nothing is coming up', () => {
    expect(buildWidgetTimeline([], NOW)[0]!.props.items).toEqual([]);
  });
});
