import type { Pool } from '../db/pool.js';
import { upsertShow } from '../db/repo.js';
import { mapShow, type TvMazeClient, type TvMazeShow } from '../sources/tvmaze.js';

export interface SyncCatalogDeps {
  pool: Pool;
  tvmaze: Pick<TvMazeClient, 'getShowPage'>;
  /** Skip shows whose TVmaze popularity weight is below this. */
  minWeight?: number;
  /** Stop after this many pages (tests, or a quick trial run). */
  maxPages?: number;
  log?: (message: string) => void;
}

export interface SyncCatalogStats {
  pages: number;
  seen: number;
  listed: number;
  skipped: number;
  tracked: number;
  errors: number;
}

/**
 * A show is worth listing when it exists as something to watch: it has premiered (or is on air), or will premiere.
 * Shows still "In Development" have nothing to watch yet.
 */
export function isWatchable(show: Pick<TvMazeShow, 'status' | 'premiered'>): boolean {
  if (show.status === 'In Development') return false;
  return Boolean(show.premiered) || show.status === 'Running';
}

/**
 * Weekly job: lists every watchable show in TVmaze's index (ended ones included), so Discover and search are not
 * limited to what is on air. Running shows are also marked "tracked" so their schedules are refreshed nightly;
 * ended shows are only listed, because their schedule no longer changes.
 */
export async function syncCatalog(deps: SyncCatalogDeps): Promise<SyncCatalogStats> {
  const { pool, tvmaze, log = () => undefined, minWeight = 0 } = deps;
  const stats: SyncCatalogStats = { pages: 0, seen: 0, listed: 0, skipped: 0, tracked: 0, errors: 0 };

  for (let page = 0; deps.maxPages === undefined || page < deps.maxPages; page++) {
    const shows = await tvmaze.getShowPage(page);
    if (shows === null) break;
    stats.pages++;
    for (const raw of shows) {
      stats.seen++;
      if (!isWatchable(raw) || (raw.weight ?? 0) < minWeight) {
        stats.skipped++;
        continue;
      }
      try {
        const running = raw.status === 'Running';
        await upsertShow(pool, mapShow(raw), { tracked: running, listed: true });
        stats.listed++;
        if (running) stats.tracked++;
      } catch (err) {
        stats.errors++;
        log(`show ${raw.id}: ${(err as Error).message}`);
      }
    }
    if (stats.pages % 25 === 0) log(`catalog: ${stats.pages} pages, ${stats.listed} listed so far`);
  }
  return stats;
}
