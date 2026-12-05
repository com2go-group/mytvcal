import type { Episode } from '../api/types';

const DAY = 86_400_000;

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** "Today", "Tomorrow", "Wed 14 Jan" — in the phone's own calendar. */
export function dayLabel(date: Date, now = new Date()): string {
  const diff = Math.round((startOfDay(date) - startOfDay(now)) / DAY);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

/** The instant the episode starts on the phone's clock, or its date (midnight local) when the time isn't known. */
export function episodeDate(e: Pick<Episode, 'airsAt' | 'airdate'>): Date {
  if (e.airsAt) return new Date(e.airsAt);
  const [y, m, d] = e.airdate.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

export function timeLabel(e: Pick<Episode, 'airsAt' | 'timeKnown'>): string {
  return e.timeKnown && e.airsAt ? new Date(e.airsAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : 'Date only';
}

export function whenLabel(e: Pick<Episode, 'airsAt' | 'airdate' | 'timeKnown'>): string {
  return `${dayLabel(episodeDate(e))} · ${timeLabel(e)}`;
}

/** "in 3 days", "in 2 h", "aired" — short countdown for the next episode. */
export function countdown(e: Pick<Episode, 'airsAt' | 'airdate' | 'timeKnown' | 'aired'>, now = new Date()): string {
  if (e.aired) return 'Aired';
  const target = episodeDate(e).getTime();
  const ms = target - now.getTime();
  if (!e.timeKnown) {
    const days = Math.round((startOfDay(new Date(target)) - startOfDay(now)) / DAY);
    return days < 0 ? 'Aired' : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `in ${days} days`;
  }
  if (ms <= 0) return 'Airing now';
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `in ${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `in ${hrs} h`;
  return `in ${Math.round(hrs / 24)} days`;
}
