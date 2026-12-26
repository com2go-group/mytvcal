import type { PoolClient } from 'pg';
import type { EpisodeInput, ShowInput } from '../sources/tvmaze.js';
import { withTx, type Pool, type Queryable } from './pool.js';

export async function upsertShow(db: Queryable, s: ShowInput, opts: { tracked: boolean; listed?: boolean }): Promise<number> {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO shows (tvmaze_id, title, status, genres, country_code, country_name, timezone, network, language,
                        premiered, rating, weight, imdb_id, image_url, summary, tracked, tvmaze_updated, last_synced_at, listed)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17, now(), $18)
     ON CONFLICT (tvmaze_id) DO UPDATE SET
       title = EXCLUDED.title, status = EXCLUDED.status, genres = EXCLUDED.genres,
       country_code = EXCLUDED.country_code, country_name = EXCLUDED.country_name, timezone = EXCLUDED.timezone,
       network = EXCLUDED.network, language = EXCLUDED.language, premiered = EXCLUDED.premiered,
       rating = EXCLUDED.rating, weight = EXCLUDED.weight, imdb_id = EXCLUDED.imdb_id,
       image_url = EXCLUDED.image_url, summary = EXCLUDED.summary,
       tracked = shows.tracked OR EXCLUDED.tracked,
       listed = shows.listed OR EXCLUDED.listed,
       tvmaze_updated = EXCLUDED.tvmaze_updated, last_synced_at = now(), updated_at = now()
     RETURNING id`,
    [
      s.tvmazeId, s.title, s.status, s.genres, s.countryCode, s.countryName, s.timezone, s.network, s.language,
      s.premiered, s.rating, s.weight, s.imdbId, s.imageUrl, s.summary, opts.tracked, s.tvmazeUpdated,
      opts.tracked || (opts.listed ?? false),
    ],
  );
  return rows[0]!.id;
}

export interface EpisodeSyncResult {
  inserted: number;
  updated: number;
  moved: number;
  removed: number;
}

/**
 * Stores the full episode list of a show. Any upcoming episode whose date or air time moved is recorded in
 * schedule_changes so a "moved" notification can be sent. Also refreshes shows.recent_at.
 */
export async function replaceEpisodes(pool: Pool, showId: number, episodes: EpisodeInput[]): Promise<EpisodeSyncResult> {
  return withTx(pool, async (tx: PoolClient) => {
    const existing = new Map(
      (
        await tx.query<{ id: number; tvmaze_id: number; airdate: string; airs_at: Date | null }>(
          `SELECT id, tvmaze_id, to_char(airdate,'YYYY-MM-DD') AS airdate, airs_at FROM episodes WHERE show_id = $1`,
          [showId],
        )
      ).rows.map((r) => [r.tvmaze_id, r]),
    );
    const result: EpisodeSyncResult = { inserted: 0, updated: 0, moved: 0, removed: 0 };
    const today = new Date().toISOString().slice(0, 10);

    for (const e of episodes) {
      const { rows } = await tx.query<{ id: number }>(
        `INSERT INTO episodes (show_id, tvmaze_id, season, number, title, type, airdate, airs_at, runtime)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (tvmaze_id) DO UPDATE SET
           show_id = EXCLUDED.show_id, season = EXCLUDED.season, number = EXCLUDED.number, title = EXCLUDED.title,
           type = EXCLUDED.type, airdate = EXCLUDED.airdate, airs_at = EXCLUDED.airs_at, runtime = EXCLUDED.runtime,
           updated_at = now()
         RETURNING id`,
        [showId, e.tvmazeId, e.season, e.number, e.title, e.type, e.airdate, e.airsAt, e.runtime],
      );
      const old = existing.get(e.tvmazeId);
      if (!old) {
        result.inserted++;
        continue;
      }
      result.updated++;
      const sameInstant = (old.airs_at?.getTime() ?? null) === (e.airsAt?.getTime() ?? null);
      if ((old.airdate !== e.airdate || !sameInstant) && (e.airdate >= today || old.airdate >= today)) {
        result.moved++;
        await tx.query(
          `INSERT INTO schedule_changes (episode_id, old_airdate, new_airdate, old_airs_at, new_airs_at)
           VALUES ($1,$2,$3,$4,$5)`,
          [rows[0]!.id, old.airdate, e.airdate, old.airs_at, e.airsAt],
        );
      }
    }

    // Upcoming episodes that disappeared from TVmaze (cancelled / merged) are removed; the past is kept.
    const keep = episodes.map((e) => e.tvmazeId);
    const removed = await tx.query(
      `DELETE FROM episodes WHERE show_id = $1 AND airdate >= CURRENT_DATE AND NOT (tvmaze_id = ANY($2::int[]))`,
      [showId, keep],
    );
    result.removed = removed.rowCount ?? 0;

    await tx.query(
      `UPDATE shows s SET recent_at = COALESCE(
         (SELECT min(e.airdate) FROM episodes e
           WHERE e.show_id = s.id AND e.type = 'regular'
             AND e.season = (SELECT max(e2.season) FROM episodes e2
                              WHERE e2.show_id = s.id AND e2.type = 'regular' AND e2.airdate <= CURRENT_DATE)),
         s.premiered)
       WHERE s.id = $1`,
      [showId],
    );
    return result;
  });
}

export async function recordJob<T extends object>(
  pool: Pool,
  job: string,
  fn: () => Promise<T>,
): Promise<T> {
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO job_runs (job) VALUES ($1) RETURNING id`, [job]);
  const id = rows[0]!.id;
  try {
    const stats = await fn();
    await pool.query(`UPDATE job_runs SET finished_at = now(), ok = true, stats = $2 WHERE id = $1`, [id, JSON.stringify(stats)]);
    return stats;
  } catch (err) {
    await pool.query(`UPDATE job_runs SET finished_at = now(), ok = false, error = $2 WHERE id = $1`, [
      id,
      err instanceof Error ? err.message : String(err),
    ]);
    throw err;
  }
}
