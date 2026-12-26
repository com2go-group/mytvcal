import { PgBoss } from 'pg-boss';
import type { Config } from '../config.js';
import type { Pool } from '../db/pool.js';
import { JOB_NAMES, runJob, type JobName } from './context.js';

/**
 * Starts the nightly scheduler. Jobs are queued in Postgres (pg-boss), so a restart or deploy at 02:00 does not
 * lose a run (`missed: 'once'`), and a failed run is retried with backoff.
 */
export async function startScheduler(pool: Pool, config: Config): Promise<PgBoss> {
  const boss = new PgBoss(config.DATABASE_URL);
  boss.on('error', (err) => console.error('[scheduler]', err.message));
  await boss.start();

  const crons: Record<JobName, string> = {
    'sync-show-list': config.CRON_SYNC_SHOW_LIST,
    'sync-catalog': config.CRON_SYNC_CATALOG,
    'sync-episodes': config.CRON_SYNC_EPISODES,
    'send-push': config.CRON_SEND_PUSH,
  };

  for (const name of JOB_NAMES) {
    await boss.createQueue(name);
    await boss.work(name, async () => {
      const stats = await runJob(name, pool, config);
      console.log(`[${name}] done`, JSON.stringify(stats));
    });
    await boss.schedule(name, crons[name], {}, {
      tz: config.CRON_TIMEZONE,
      missed: 'once',
      retryLimit: 2,
      retryDelay: 600,
      retryBackoff: true,
      expireInSeconds: 6 * 3600,
    });
    console.log(`[scheduler] ${name} scheduled "${crons[name]}" (${config.CRON_TIMEZONE})`);
  }
  return boss;
}
