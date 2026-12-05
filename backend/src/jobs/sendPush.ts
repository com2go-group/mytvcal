import type { Pool } from '../db/pool.js';
import { localParts } from '../lib/time.js';
import { episodeCode } from '../api/dto.js';

export interface SendPushStats {
  changes: number;
  messages: number;
  sent: number;
  invalidTokens: number;
}

export interface ChangeRow {
  change_id: string;
  episode_id: number;
  device_id: string;
  push_token: string;
  timezone: string;
  show_id: number;
  show_title: string;
  season: number;
  number: number | null;
  new_airdate: string;
  new_airs_at: Date | null;
}

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: { showId: number };
  sound: 'default';
  channelId: 'episodes';
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Fri 25 Dec" from "2026-12-25", without depending on the server's locale data. */
export function shortDate(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** Pure: one message per device and episode (the newest change wins), worded in the device's own time zone. */
export function buildMessages(rows: ChangeRow[]): PushMessage[] {
  const latest = new Map<string, ChangeRow>();
  for (const r of rows) {
    const key = `${r.device_id}:${r.episode_id}`;
    const prev = latest.get(key);
    if (!prev || Number(r.change_id) > Number(prev.change_id)) latest.set(key, r);
  }
  return [...latest.values()].map((r) => {
    let when: string;
    if (r.new_airs_at) {
      const p = localParts(r.new_airs_at, r.timezone);
      when = `${shortDate(p.date)} at ${p.time}`;
    } else {
      when = shortDate(r.new_airdate);
    }
    return {
      to: r.push_token,
      title: `${r.show_title} · ${episodeCode(r.season, r.number)}`,
      body: `Air time changed: now ${when}`,
      data: { showId: r.show_id },
      sound: 'default',
      channelId: 'episodes',
    };
  });
}

interface Ticket {
  status: 'ok' | 'error';
  details?: { error?: string };
}

/**
 * Sends "air time changed" notifications for upcoming episodes to everyone who follows the show (reminders on).
 * A change is marked as handled only after Expo accepted the request, so a network failure is retried next run.
 */
export async function sendPush(opts: { pool: Pool; url: string; log?: (m: string) => void; fetchFn?: typeof fetch }): Promise<SendPushStats> {
  const { pool, url } = opts;
  const log = opts.log ?? (() => undefined);
  const doFetch = opts.fetchFn ?? fetch;

  const pending = await pool.query<{ id: string }>(
    `SELECT c.id FROM schedule_changes c WHERE c.notified_at IS NULL AND c.detected_at > now() - interval '2 days'`,
  );
  const ids = pending.rows.map((r) => r.id);
  const stats: SendPushStats = { changes: ids.length, messages: 0, sent: 0, invalidTokens: 0 };
  if (!ids.length) return stats;

  const { rows } = await pool.query<ChangeRow>(
    `SELECT c.id::text AS change_id, c.episode_id, d.id AS device_id, d.push_token, d.timezone,
            s.id AS show_id, s.title AS show_title, e.season, e.number,
            to_char(c.new_airdate,'YYYY-MM-DD') AS new_airdate, c.new_airs_at
       FROM schedule_changes c
       JOIN episodes e ON e.id = c.episode_id
       JOIN shows s ON s.id = e.show_id
       JOIN follows f ON f.show_id = s.id AND f.notify <> 'off'
       JOIN devices d ON d.id = f.device_id AND d.push_token IS NOT NULL
      WHERE c.id = ANY($1::bigint[]) AND c.new_airdate >= CURRENT_DATE`,
    [ids],
  );
  const messages = buildMessages(rows);
  stats.messages = messages.length;

  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    const res = await doFetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(batch),
    });
    if (!res.ok) throw new Error(`Expo push returned ${res.status}`);
    const body = (await res.json()) as { data?: Ticket[] };
    const dead: string[] = [];
    (body.data ?? []).forEach((t, idx) => {
      if (t.status === 'ok') stats.sent++;
      else if (t.details?.error === 'DeviceNotRegistered') dead.push(batch[idx]!.to);
    });
    if (dead.length) {
      stats.invalidTokens += dead.length;
      await pool.query(`UPDATE devices SET push_token = NULL WHERE push_token = ANY($1::text[])`, [dead]);
    }
  }

  await pool.query(`UPDATE schedule_changes SET notified_at = now() WHERE id = ANY($1::bigint[])`, [ids]);
  log(`push: ${stats.messages} messages, ${stats.sent} sent`);
  return stats;
}
