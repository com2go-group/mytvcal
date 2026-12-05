import type { UpcomingItem } from '../api/types';
import { episodeDate } from './when';

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export interface TodayGroups {
  /** Not aired yet (or airing now), soonest first; date-only episodes come last. */
  later: UpcomingItem[];
  /** Already aired earlier today. */
  earlier: UpcomingItem[];
}

/** Pure: the episodes that air on the phone's current calendar day. */
export function todayItems(items: UpcomingItem[], now = new Date()): TodayGroups {
  const mine = items.filter((e) => sameDay(episodeDate(e), now));
  const key = (e: UpcomingItem) => (e.timeKnown ? episodeDate(e).getTime() : Number.MAX_SAFE_INTEGER);
  const earlier = mine.filter((e) => e.timeKnown && e.aired).sort((a, b) => key(a) - key(b));
  const later = mine.filter((e) => !(e.timeKnown && e.aired)).sort((a, b) => key(a) - key(b) || a.show.title.localeCompare(b.show.title));
  return { later, earlier };
}
