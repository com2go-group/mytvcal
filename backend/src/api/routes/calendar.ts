import type { FastifyInstance } from 'fastify';
import type { Pool } from '../../db/pool.js';
import { buildCalendar, type IcsEvent } from '../../lib/ics.js';
import { episodeCode } from '../dto.js';

interface FeedRow {
  tvmaze_id: number;
  show_title: string;
  imdb_id: string | null;
  network: string | null;
  season: number;
  number: number | null;
  title: string;
  airdate: string;
  airs_at: Date | null;
  runtime: number | null;
  updated_at: Date;
  notify: string;
  lead_minutes: number;
}

/**
 * Personal calendar feed. A user subscribes to this URL once in Google/Apple Calendar and episodes appear and move
 * by themselves when air times change. What it contains follows each show's "calendar" setting (next | all).
 */
export function registerCalendarRoutes(app: FastifyInstance, pool: Pool): void {
  app.get('/calendar/:file', async (req, reply) => {
    const m = /^([A-Za-z0-9_-]{20,64})\.ics$/.exec((req.params as { file: string }).file);
    if (!m) return reply.code(404).send('Not found');
    const device = (await pool.query<{ id: string }>(`SELECT id FROM devices WHERE feed_token = $1`, [m[1]])).rows[0];
    if (!device) return reply.code(404).send('Not found');

    const { rows } = await pool.query<FeedRow>(
      `SELECT e.tvmaze_id, s.title AS show_title, s.imdb_id, s.network, e.season, e.number, e.title,
              to_char(e.airdate,'YYYY-MM-DD') AS airdate, e.airs_at, e.runtime, e.updated_at, f.notify, f.lead_minutes
         FROM follows f
         JOIN shows s ON s.id = f.show_id
         JOIN episodes e ON e.show_id = s.id
        WHERE f.device_id = $1
          AND (
            (f.calendar = 'all' AND e.airdate BETWEEN CURRENT_DATE - 14 AND CURRENT_DATE + 180)
            OR (f.calendar = 'next' AND e.id = (
                  SELECT n.id FROM episodes n
                   WHERE n.show_id = s.id AND COALESCE(n.airs_at, (n.airdate + 1)::timestamptz) >= now()
                   ORDER BY n.airdate, n.airs_at LIMIT 1))
          )
        ORDER BY e.airdate, e.airs_at
        LIMIT 5000`,
      [device.id],
    );

    const events: IcsEvent[] = rows.map((r) => ({
      uid: `ep-${r.tvmaze_id}@mytvcal.app`,
      summary: `${r.show_title} ${episodeCode(r.season, r.number)}: ${r.title}`,
      description: [r.network ? `On ${r.network}` : null, r.airs_at ? null : 'Air time not announced yet', r.imdb_id ? `https://www.imdb.com/title/${r.imdb_id}/` : null]
        .filter(Boolean)
        .join('\n'),
      start: r.airs_at ?? r.airdate,
      durationMinutes: r.runtime ?? 60,
      updatedAt: r.updated_at,
      alarmMinutesBefore: r.notify === 'before' || r.notify === 'both' ? r.lead_minutes : null,
    }));

    return reply
      .header('content-type', 'text/calendar; charset=utf-8')
      .header('cache-control', 'private, max-age=900')
      .send(buildCalendar({ name: 'myTVcal', events }));
  });
}
