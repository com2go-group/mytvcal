import type { Config } from '../config.js';
import { recordJob } from '../db/repo.js';
import type { Pool } from '../db/pool.js';
import { fetchMenuHtml, parseMenu } from '../sources/epguides.js';
import { TvMazeClient } from '../sources/tvmaze.js';
import { sendPush, type SendPushStats } from './sendPush.js';
import { syncCatalog, type SyncCatalogStats } from './syncCatalog.js';
import { syncEpisodes, type SyncEpisodesStats } from './syncEpisodes.js';
import { syncShowList, type SyncShowListStats } from './syncShowList.js';

export type JobName = 'sync-show-list' | 'sync-catalog' | 'sync-episodes' | 'send-push';
export const JOB_NAMES: JobName[] = ['sync-show-list', 'sync-catalog', 'sync-episodes', 'send-push'];

/** Runs one job against the real sources and records the outcome in job_runs. */
export async function runJob(
  name: JobName,
  pool: Pool,
  config: Config,
  opts: { limit?: number; force?: boolean; log?: (m: string) => void } = {},
): Promise<SyncShowListStats | SyncCatalogStats | SyncEpisodesStats | SendPushStats> {
  const log = opts.log ?? ((m: string) => console.log(`[${name}] ${m}`));
  const tvmaze = new TvMazeClient({ baseUrl: config.TVMAZE_BASE_URL, userAgent: config.USER_AGENT });
  return recordJob(pool, name, async () => {
    if (name === 'sync-show-list') {
      return syncShowList({
        pool,
        tvmaze,
        minShows: config.EPGUIDES_MIN_SHOWS,
        limit: opts.limit,
        log,
        loadMenu: async () =>
          parseMenu(await fetchMenuHtml(config.EPGUIDES_MENU_URL, config.USER_AGENT), config.EPGUIDES_MENU_URL),
      });
    }
    if (name === 'sync-catalog') return syncCatalog({ pool, tvmaze, minWeight: config.CATALOG_MIN_WEIGHT, maxPages: opts.limit, log });
    if (name === 'send-push') return sendPush({ pool, url: config.EXPO_PUSH_URL, log });
    return syncEpisodes({ pool, tvmaze, log, limit: opts.limit, force: opts.force });
  });
}
