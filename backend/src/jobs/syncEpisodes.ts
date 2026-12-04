import type { Pool } from '../db/pool.js';
import { replaceEpisodes, upsertShow } from '../db/repo.js';
import { mapEpisode, mapShow, type EpisodeInput, type TvMazeClient } from '../sources/tvmaze.js';

export interface SyncEpisodesDeps {
  pool: Pool;
  tvmaze: Pick<TvMazeClient, 'getShow' | 'getEpisodes' | 'getUpdates'>;
  log?: (message: string) => void;
  /** Refresh every tracked show even if TVmaze says nothing changed. */
  force?: boolean;
  limit?: number;
}

export interface SyncEpisodesStats {
  tracked: number;
  refreshed: number;
  skipped: number;
  missing: number;
  errors: number;
  episodesInserted: number;
  episodesMoved: number;
}

/** Shows we have not refreshed for this long are refreshed even if TVmaze's change feed does not mention them. */
const SAFETY_REFRESH_DAYS = 6;

/**
 * Nightly job 2: for every tracked show, pulls its current episode list (with exact air times) from TVmaze.
 * Uses TVmaze's "what changed in the last day" feed so a typical night touches only a small fraction of shows.
 */
export async function syncEpisodes(deps: SyncEpisodesDeps): Promise<SyncEpisodesStats> {
  const { pool, tvmaze, log = () => undefined } = deps;
  const stats: SyncEpisodesStats = {
    tracked: 0, refreshed: 0, skipped: 0, missing: 0, errors: 0, episodesInserted: 0, episodesMoved: 0,
  };

  let updates: Record<string, number> | null = null;
  try {
    updates = await tvmaze.getUpdates('day');
  } catch (err) {
    log(`could not read TVmaze's change feed (${(err as Error).message}); refreshing every tracked show`);
  }

  const shows = await pool.query<{
    id: number;
    tvmaze_id: number;
    tvmaze_updated: string | null;
    never: boolean;
    stale: boolean;
  }>(
    `SELECT id, tvmaze_id, tvmaze_updated,
            episodes_synced_at IS NULL AS never,
            episodes_synced_at < now() - make_interval(days => $1) AS stale
       FROM shows WHERE tracked
      ORDER BY episodes_synced_at NULLS FIRST, id
      LIMIT $2`,
    [SAFETY_REFRESH_DAYS, deps.limit ?? 100_000],
  );
  stats.tracked = shows.rowCount ?? 0;

  for (const row of shows.rows) {
    const changedUpstream = updates === null || (updates[String(row.tvmaze_id)] ?? 0) > Number(row.tvmaze_updated ?? 0);
    if (!deps.force && !row.never && !row.stale && !changedUpstream) {
      stats.skipped++;
      continue;
    }
    try {
      const raw = await tvmaze.getShow(row.tvmaze_id);
      if (!raw) {
        stats.missing++;
        await pool.query(`UPDATE shows SET tracked = false WHERE id = $1`, [row.id]);
        continue;
      }
      await upsertShow(pool, mapShow(raw), { tracked: true });
      const episodes = (await tvmaze.getEpisodes(row.tvmaze_id)).map(mapEpisode).filter((e): e is EpisodeInput => e !== null);
      const result = await replaceEpisodes(pool, row.id, episodes);
      await pool.query(`UPDATE shows SET episodes_synced_at = now() WHERE id = $1`, [row.id]);
      stats.refreshed++;
      stats.episodesInserted += result.inserted;
      stats.episodesMoved += result.moved;
    } catch (err) {
      stats.errors++;
      log(`show ${row.tvmaze_id}: ${(err as Error).message}`);
    }
  }
  return stats;
}
