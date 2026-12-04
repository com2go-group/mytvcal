import type { UpcomingItem } from '../api/types';
import { episodeDate } from './when';

export interface PlannedNotification {
  id: string;
  at: Date;
  title: string;
  body: string;
  showId: number;
}

/** iOS keeps at most 64 pending local notifications, so we plan the soonest ones only. */
export const MAX_PENDING = 60;

function leadLabel(minutes: number): string {
  if (minutes >= 1440) return `${Math.round(minutes / 1440)} day${minutes >= 2880 ? 's' : ''}`;
  if (minutes >= 60) return `${Math.round(minutes / 60)} h`;
  return `${minutes} min`;
}

const clock = (d: Date) => d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

/** Pure: decides which reminders should exist right now, from the user's follows and the episode list. */
export function planNotifications(items: UpcomingItem[], now = new Date(), limit = MAX_PENDING): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  for (const ep of items) {
    const mode = ep.following.notify;
    if (mode === 'off') continue;
    const name = `${ep.show.title} · ${ep.code}`;

    if (!ep.timeKnown || !ep.airsAt) {
      // Streaming releases have a date but no clock time: one reminder that morning.
      const day = episodeDate(ep);
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0, 0);
      if (at > now) out.push({ id: `d-${ep.id}`, at, title: name, body: 'New episode out today', showId: ep.show.id });
      continue;
    }

    const start = new Date(ep.airsAt);
    if (mode === 'before' || mode === 'both') {
      const at = new Date(start.getTime() - ep.following.leadMinutes * 60_000);
      if (at > now) {
        const body = ep.following.leadMinutes === 0 ? `Starting now (${clock(start)})` : `Starts in ${leadLabel(ep.following.leadMinutes)} · ${clock(start)}`;
        out.push({ id: `b-${ep.id}`, at, title: name, body, showId: ep.show.id });
      }
    }
    if (mode === 'after' || mode === 'both') {
      const at = new Date(start.getTime() + (ep.runtime ?? 60) * 60_000);
      if (at > now) out.push({ id: `a-${ep.id}`, at, title: name, body: 'This episode has just aired', showId: ep.show.id });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, limit);
}
