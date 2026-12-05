import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Config } from '../../config.js';
import type { Pool } from '../../db/pool.js';
import { isValidTimeZone } from '../../lib/time.js';
import { newDeviceCredentials, requireDevice } from '../auth.js';
import { episodeDto, NOT_YET_AIRED, SHOW_COLUMNS, showDto, type EpisodeRow, type ShowRow } from '../dto.js';

const timezone = z.string().max(64).refine(isValidTimeZone, 'Unknown IANA time zone, e.g. Europe/Paris');

const followBody = z.object({
  /** before = alert ahead of airing, after = alert once it has aired, both, or off. */
  notify: z.enum(['before', 'after', 'both', 'off']).default('before'),
  leadMinutes: z.number().int().min(0).max(1440).default(60),
  /** Which episodes the personal calendar feed contains for this show. */
  calendar: z.enum(['none', 'next', 'all']).default('none'),
});

const feedUrl = (config: Config, token: string) => `${config.PUBLIC_BASE_URL.replace(/\/$/, '')}/calendar/${token}.ics`;

export function registerMeRoutes(app: FastifyInstance, pool: Pool, config: Config): void {
  // Anonymous registration: one per app install. The token is shown once and kept in the phone's secure storage.
  app.post('/v1/devices', async (req, reply) => {
    const body = z
      .object({ timezone, platform: z.enum(['ios', 'android', 'web']).default('ios') })
      .parse(req.body);
    const c = newDeviceCredentials();
    await pool.query(
      `INSERT INTO devices (id, token_hash, feed_token, timezone, platform) VALUES ($1,$2,$3,$4,$5)`,
      [c.id, c.tokenHash, c.feedToken, body.timezone, body.platform],
    );
    return reply.code(201).send({ deviceId: c.id, token: c.token, feedUrl: feedUrl(config, c.feedToken) });
  });

  app.register(async (me) => {
    me.addHook('preHandler', requireDevice(pool));

    me.get('/v1/me', async (req) => {
      const { rows } = await pool.query<{ timezone: string; platform: string; feed_token: string }>(
        `SELECT timezone, platform, feed_token FROM devices WHERE id = $1`,
        [req.device!.id],
      );
      const d = rows[0]!;
      return { deviceId: req.device!.id, timezone: d.timezone, platform: d.platform, feedUrl: feedUrl(config, d.feed_token) };
    });

    me.patch('/v1/me', async (req) => {
      const body = z.object({ timezone: timezone.optional(), pushToken: z.string().max(300).nullable().optional() }).parse(req.body);
      await pool.query(
        `UPDATE devices SET timezone = COALESCE($2, timezone),
                            push_token = CASE WHEN $3::boolean THEN $4 ELSE push_token END
          WHERE id = $1`,
        [req.device!.id, body.timezone ?? null, body.pushToken !== undefined, body.pushToken ?? null],
      );
      return { ok: true };
    });

    /** Deletes this install's data for good: the device, its follows and its calendar feed. */
    me.delete('/v1/me', async (req, reply) => {
      await pool.query(`DELETE FROM devices WHERE id = $1`, [req.device!.id]);
      return reply.code(204).send();
    });

    me.get('/v1/me/follows', async (req) => {
      const tz = req.device!.timezone;
      const { rows } = await pool.query<
        ShowRow & { notify: string; lead_minutes: number; calendar: string; ep: EpisodeRow | null }
      >(
        `SELECT ${SHOW_COLUMNS}, f.notify, f.lead_minutes, f.calendar,
                (SELECT to_jsonb(x) FROM (
                   SELECT e.id, e.season, e.number, e.title, to_char(e.airdate,'YYYY-MM-DD') AS airdate, e.airs_at, e.runtime
                     FROM episodes e WHERE e.show_id = s.id AND ${NOT_YET_AIRED}
                    ORDER BY e.airdate, e.airs_at LIMIT 1) x) AS ep
           FROM follows f JOIN shows s ON s.id = f.show_id
          WHERE f.device_id = $1 ORDER BY s.title`,
        [req.device!.id],
      );
      return {
        items: rows.map((r) => ({
          ...showDto(r),
          following: { notify: r.notify, leadMinutes: r.lead_minutes, calendar: r.calendar },
          next: r.ep ? episodeDto({ ...r.ep, airs_at: r.ep.airs_at ? new Date(r.ep.airs_at) : null }, tz) : null,
        })),
      };
    });

    me.put('/v1/me/follows/:showId', async (req, reply) => {
      const { showId } = z.object({ showId: z.coerce.number().int().positive() }).parse(req.params);
      const body = followBody.parse(req.body ?? {});
      const exists = await pool.query(`UPDATE shows SET tracked = true WHERE id = $1 RETURNING id`, [showId]);
      if (!exists.rowCount) return reply.code(404).send({ error: 'not_found', message: 'Show not found' });
      await pool.query(
        `INSERT INTO follows (device_id, show_id, notify, lead_minutes, calendar) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (device_id, show_id) DO UPDATE SET notify = EXCLUDED.notify, lead_minutes = EXCLUDED.lead_minutes, calendar = EXCLUDED.calendar`,
        [req.device!.id, showId, body.notify, body.leadMinutes, body.calendar],
      );
      return { showId, ...body };
    });

    me.delete('/v1/me/follows/:showId', async (req, reply) => {
      const { showId } = z.object({ showId: z.coerce.number().int().positive() }).parse(req.params);
      await pool.query(`DELETE FROM follows WHERE device_id = $1 AND show_id = $2`, [req.device!.id, showId]);
      return reply.code(204).send();
    });

    /** Episodes of followed shows from `pastDays` ago to `days` ahead, with times converted to the device's time zone. */
    me.get('/v1/me/upcoming', async (req) => {
      const q = z
        .object({ days: z.coerce.number().int().min(1).max(90).default(14), pastDays: z.coerce.number().int().min(0).max(14).default(2) })
        .parse(req.query);
      const tz = req.device!.timezone;
      const { rows } = await pool.query<
        EpisodeRow & { show_id: number; show_title: string; image_url: string | null; network: string | null;
          notify: string; lead_minutes: number; calendar: string; moved: boolean }
      >(
        `SELECT e.id, e.season, e.number, e.title, to_char(e.airdate,'YYYY-MM-DD') AS airdate, e.airs_at, e.runtime,
                s.id AS show_id, s.title AS show_title, s.image_url, s.network,
                f.notify, f.lead_minutes, f.calendar,
                EXISTS (SELECT 1 FROM schedule_changes c WHERE c.episode_id = e.id AND c.detected_at > now() - interval '7 days') AS moved
           FROM follows f
           JOIN shows s ON s.id = f.show_id
           JOIN episodes e ON e.show_id = s.id
          WHERE f.device_id = $1
            AND COALESCE(e.airs_at, (e.airdate + 1)::timestamptz) >= now() - make_interval(days => $2)
            AND COALESCE(e.airs_at, e.airdate::timestamptz) < now() + make_interval(days => $3)
          ORDER BY COALESCE(e.airs_at, e.airdate::timestamptz), s.title`,
        [req.device!.id, q.pastDays, q.days],
      );
      return {
        timezone: tz,
        items: rows.map((r) => ({
          ...episodeDto(r, tz),
          show: { id: r.show_id, title: r.show_title, imageUrl: r.image_url, network: r.network },
          following: { notify: r.notify, leadMinutes: r.lead_minutes, calendar: r.calendar },
          moved: r.moved,
        })),
      };
    });
  });
}
