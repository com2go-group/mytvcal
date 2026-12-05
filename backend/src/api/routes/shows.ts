import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Pool } from '../../db/pool.js';
import type { Config } from '../../config.js';
import { TmdbClient } from '../../lib/tmdb.js';
import { authenticate } from '../auth.js';
import { episodeDto, NOT_YET_AIRED, SHOW_COLUMNS, showDto, type EpisodeRow, type ShowRow } from '../dto.js';

const list = (s: string | undefined) =>
  s ? [...new Set(s.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))].slice(0, 20) : null;

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  /** Comma separated; a show matches if it has ANY of them. */
  genre: z.string().max(300).optional(),
  /** Comma separated ISO country codes, e.g. "us,gb". */
  country: z.string().max(100).optional(),
  sort: z.enum(['popular', 'recent']).default('popular'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
});

const ORDER = {
  popular: 's.weight DESC NULLS LAST, s.rating DESC NULLS LAST, s.title',
  recent: 's.recent_at DESC NULLS LAST, s.weight DESC NULLS LAST, s.title',
} as const;

export function registerShowRoutes(app: FastifyInstance, pool: Pool, config?: Config): void {
  const tmdb = config?.TMDB_API_KEY ? new TmdbClient(config.TMDB_API_KEY) : null;
  app.get('/v1/shows', async (req) => {
    const q = listQuery.parse(req.query);
    const { rows } = await pool.query<ShowRow & { total: string }>(
      `SELECT ${SHOW_COLUMNS}, count(*) OVER() AS total
         FROM shows s
        WHERE s.tracked
          AND ($1::text IS NULL OR strpos(lower(s.title), lower($1)) > 0)
          AND ($2::text[] IS NULL OR EXISTS (SELECT 1 FROM unnest(s.genres) g WHERE lower(g) = ANY($2)))
          AND ($3::text[] IS NULL OR lower(s.country_code) = ANY($3))
        ORDER BY ${ORDER[q.sort]}
        LIMIT $4 OFFSET $5`,
      [q.q || null, list(q.genre), list(q.country), q.limit, q.offset],
    );
    return { total: rows[0] ? Number(rows[0].total) : 0, items: rows.map(showDto) };
  });

  app.get('/v1/genres', async () => {
    const { rows } = await pool.query<{ name: string; count: string }>(
      `SELECT g AS name, count(*) AS count FROM shows s, unnest(s.genres) g WHERE s.tracked GROUP BY g ORDER BY count(*) DESC, g`,
    );
    return { items: rows.map((r) => ({ name: r.name, count: Number(r.count) })) };
  });

  app.get('/v1/countries', async () => {
    const { rows } = await pool.query<{ code: string; name: string | null; count: string }>(
      `SELECT country_code AS code, max(country_name) AS name, count(*) AS count
         FROM shows WHERE tracked AND country_code IS NOT NULL GROUP BY country_code ORDER BY count(*) DESC, country_code`,
    );
    return { items: rows.map((r) => ({ code: r.code, name: r.name, count: Number(r.count) })) };
  });

  app.get('/v1/shows/:id', async (req, reply) => {
    const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params);
    const device = await authenticate(pool, req.headers.authorization);
    const tz = device?.timezone ?? 'UTC';

    const show = (
      await pool.query<ShowRow & { summary: string | null }>(`SELECT ${SHOW_COLUMNS}, s.summary FROM shows s WHERE s.id = $1`, [id])
    ).rows[0];
    if (!show) return reply.code(404).send({ error: 'not_found', message: 'Show not found' });

    const upcoming = (
      await pool.query<EpisodeRow>(
        `SELECT e.id, e.season, e.number, e.title, to_char(e.airdate,'YYYY-MM-DD') AS airdate, e.airs_at, e.runtime
           FROM episodes e WHERE e.show_id = $1 AND ${NOT_YET_AIRED}
          ORDER BY e.airdate, e.airs_at LIMIT 6`,
        [id],
      )
    ).rows.map((e) => episodeDto(e, tz));

    const follow = device
      ? (
          await pool.query<{ notify: string; lead_minutes: number; calendar: string }>(
            `SELECT notify, lead_minutes, calendar FROM follows WHERE device_id = $1 AND show_id = $2`,
            [device.id, id],
          )
        ).rows[0]
      : undefined;

    const links = (
      await pool.query<{ id: number; kind: string; label: string; url: string }>(
        `SELECT id, kind, label, url FROM show_links WHERE show_id = $1 ORDER BY id`,
        [id],
      )
    ).rows.map(({ kind, label, url }) => ({ kind, label, url }));

    return {
      ...showDto(show),
      links,
      summary: show.summary,
      next: upcoming[0] ?? null,
      upcoming: upcoming.slice(1),
      following: follow ? { notify: follow.notify, leadMinutes: follow.lead_minutes, calendar: follow.calendar } : null,
    };
  });

  /**
   * Where a show can be watched legally in a country (streaming, rent, buy). Data: TMDB, provided by JustWatch.
   * Cached for a day; `enabled: false` when no TMDB key is configured so the app can hide the section.
   */
  app.get('/v1/shows/:id/watch', async (req, reply) => {
    const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params);
    const { region } = z.object({ region: z.string().length(2).transform((r) => r.toUpperCase()).default('US') }).parse(req.query);
    const attribution = 'Streaming data from JustWatch, via TMDB';
    if (!tmdb) return { enabled: false, region, link: null, providers: [], attribution };

    const show = (await pool.query<{ imdb_id: string | null }>(`SELECT imdb_id FROM shows WHERE id = $1`, [id])).rows[0];
    if (!show) return reply.code(404).send({ error: 'not_found', message: 'Show not found' });
    if (!show.imdb_id) return { enabled: true, region, link: null, providers: [], attribution };

    const cached = (
      await pool.query<{ data: unknown }>(
        `SELECT data FROM watch_cache WHERE show_id = $1 AND region = $2 AND fetched_at > now() - interval '1 day'`,
        [id, region],
      )
    ).rows[0];
    let info = cached?.data as { link: string | null; providers: unknown[] } | undefined;
    if (!info) {
      try {
        info = await tmdb.watch(show.imdb_id, region);
      } catch (err) {
        req.log.warn({ err }, 'tmdb lookup failed');
        return { enabled: true, region, link: null, providers: [], attribution };
      }
      await pool.query(
        `INSERT INTO watch_cache (show_id, region, data) VALUES ($1,$2,$3)
         ON CONFLICT (show_id, region) DO UPDATE SET data = EXCLUDED.data, fetched_at = now()`,
        [id, region, JSON.stringify(info)],
      );
    }
    return { enabled: true, region, ...info, attribution };
  });
}
