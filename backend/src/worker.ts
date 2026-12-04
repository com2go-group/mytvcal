import { loadConfig } from './config.js';
import { migrate } from './db/migrate.js';
import { createPool } from './db/pool.js';
import { startScheduler } from './jobs/scheduler.js';

const config = loadConfig();
const pool = createPool(config.DATABASE_URL);
await migrate(pool);

if (!config.SCHEDULER_ENABLED) {
  console.log('[worker] SCHEDULER_ENABLED=false, nothing to do');
} else {
  const boss = await startScheduler(pool, config);
  const stop = async () => {
    await boss.stop({ graceful: true, timeout: 30_000 }).catch(() => undefined);
    await pool.end();
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
