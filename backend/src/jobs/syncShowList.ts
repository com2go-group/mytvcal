import type { Pool } from '../db/pool.js';
import { upsertShow } from '../db/repo.js';
import type { EpguidesEntry } from '../sources/epguides.js';
import { pickMatch } from '../sources/match.js';
import { mapShow, type TvMazeClient } from '../sources/tvmaze.js';

export interface SyncShowListDeps {
  pool: Pool;
  tvmaze: Pick<TvMazeClient, 'searchShows'>;
  /** Downloads and parses epguides' "current shows" page. */
  loadMenu: () => Promise<EpguidesEntry[]>;
  minShows: number;
  log?: (message: string) => void;
  /** Max number of epguides entries to match against TVmaze in one run (the first run has many). */
  limit?: number;
}

export interface SyncShowListStats {
  parsed: number;
  newEntries: number;
  matched: number;
  unmatched: number;
  errors: number;
  untracked: number;
}

/**
 * Nightly job 1: reads epguides' list of current shows, maps each new one to TVmaze, and marks those shows as
 * "tracked" so job 2 keeps their episodes up to date.
 */
export async function syncShowList(deps: SyncShowListDeps): Promise<SyncShowListStats> {
  const { pool, tvmaze, log = () => undefined } = deps;
  const stats: SyncShowListStats = { parsed: 0, newEntries: 0, matched: 0, unmatched: 0, errors: 0, untracked: 0 };

  const entries = await deps.loadMenu();
  stats.parsed = entries.length;
  if (entries.length < deps.minShows) {
    throw new Error(
      `epguides returned only ${entries.length} shows (expected at least ${deps.minShows}); the page layout may have changed. Nothing was changed.`,
    );
  }

  const startedAt = (await pool.query<{ now: Date }>('SELECT now() AS now')).rows[0]!.now;
  const upsert = await pool.query(
    `INSERT INTO epguides_entries (slug, title, on_current, last_seen_at)
     SELECT slug, title, true, now() FROM unnest($1::text[], $2::text[]) AS t(slug, title)
     ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, on_current = true, last_seen_at = now()
     RETURNING (xmax = 0) AS inserted`,
    [entries.map((e) => e.slug), entries.map((e) => e.title)],
  );
  stats.newEntries = upsert.rows.filter((r: { inserted: boolean }) => r.inserted).length;
  await pool.query(`UPDATE epguides_entries SET on_current = false WHERE last_seen_at < $1 AND on_current`, [startedAt]);

  const pending = await pool.query<{ slug: string; title: string }>(
    `SELECT slug, title FROM epguides_entries
      WHERE on_current AND (match_status = 'pending'
         OR (match_status = 'unmatched' AND match_checked_at < now() - interval '7 days'))
      ORDER BY first_seen_at, slug
      LIMIT $1`,
    [deps.limit ?? 100_000],
  );
  log(`epguides: ${entries.length} shows, ${pending.rowCount} to match against TVmaze`);

  for (const entry of pending.rows) {
    try {
      const match = pickMatch(entry.title, await tvmaze.searchShows(entry.title));
      if (match) {
        await upsertShow(pool, mapShow(match), { tracked: true });
        await pool.query(
          `UPDATE epguides_entries SET tvmaze_id = $2, match_status = 'matched', match_checked_at = now() WHERE slug = $1`,
          [entry.slug, match.id],
        );
        stats.matched++;
      } else {
        await pool.query(
          `UPDATE epguides_entries SET match_status = 'unmatched', match_checked_at = now() WHERE slug = $1`,
          [entry.slug],
        );
        stats.unmatched++;
      }
    } catch (err) {
      stats.errors++;
      log(`could not match "${entry.title}": ${(err as Error).message}`);
    }
  }

  // Everything epguides currently lists (matched or manually mapped) is tracked.
  await pool.query(
    `UPDATE shows SET tracked = true
      WHERE NOT tracked AND tvmaze_id IN (SELECT tvmaze_id FROM epguides_entries
                                           WHERE on_current AND match_status IN ('matched','manual') AND tvmaze_id IS NOT NULL)`,
  );
  // Shows that left epguides' list and that nobody follows stop being refreshed every night.
  const untracked = await pool.query(
    `UPDATE shows SET tracked = false
      WHERE tracked
        AND status IS DISTINCT FROM 'Running' -- the catalog job tracks every running show
        AND NOT EXISTS (SELECT 1 FROM follows f WHERE f.show_id = shows.id)
        AND tvmaze_id NOT IN (SELECT tvmaze_id FROM epguides_entries
                               WHERE on_current AND tvmaze_id IS NOT NULL)`,
  );
  stats.untracked = untracked.rowCount ?? 0;
  return stats;
}
