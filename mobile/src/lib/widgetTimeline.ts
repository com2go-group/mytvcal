import type { UpcomingItem } from '../api/types';
import { episodeDate } from './when';

export interface WidgetEpisodeData {
  show: string;
  code: string;
  at: number | null;
  day: number;
}
export interface TimelineEntry {
  date: Date;
  props: { items: WidgetEpisodeData[] };
}

const noon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime();

/**
 * Pure: what the home-screen widget shows over time. The first entry is "now"; after each timed episode has
 * finished, a later entry drops it, so the widget stays right even if the app is not opened for days.
 */
export function buildWidgetTimeline(items: UpcomingItem[], now = new Date(), maxItems = 8): TimelineEntry[] {
  const upcoming = items
    .filter((e) => !(e.timeKnown && e.aired))
    .filter((e) => (e.timeKnown ? new Date(e.airsAt!).getTime() + (e.runtime ?? 60) * 60_000 > now.getTime() : noon(episodeDate(e)) >= noon(now)))
    .sort((a, b) => episodeDate(a).getTime() - episodeDate(b).getTime())
    .slice(0, maxItems);

  const data: WidgetEpisodeData[] = upcoming.map((e) => ({
    show: e.show.title,
    code: e.code,
    at: e.timeKnown && e.airsAt ? new Date(e.airsAt).getTime() : null,
    day: noon(episodeDate(e)),
  }));

  const entries: TimelineEntry[] = [{ date: now, props: { items: data } }];
  upcoming.forEach((e, i) => {
    if (!e.timeKnown || !e.airsAt) return;
    const endsAt = new Date(new Date(e.airsAt).getTime() + (e.runtime ?? 60) * 60_000);
    if (endsAt > now) entries.push({ date: endsAt, props: { items: data.slice(i + 1) } });
  });
  return entries.sort((a, b) => a.date.getTime() - b.date.getTime());
}
