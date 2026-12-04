/** Run a job once, by hand:  npm run job -w backend -- sync-show-list [--limit 20] [--force] */
import { loadConfig } from '../config.js';
import { createPool } from '../db/pool.js';
import { migrate } from '../db/migrate.js';
import { JOB_NAMES, runJob, type JobName } from './context.js';

const [name, ...rest] = process.argv.slice(2);
if (!name || !JOB_NAMES.includes(name as JobName)) {
  console.error(`Usage: job <${JOB_NAMES.join('|')}> [--limit N] [--force]`);
  process.exit(2);
}
const limitIdx = rest.indexOf('--limit');
const limit = limitIdx >= 0 ? Number(rest[limitIdx + 1]) : undefined;

const config = loadConfig();
const pool = createPool(config.DATABASE_URL);
try {
  await migrate(pool);
  const stats = await runJob(name as JobName, pool, config, { limit, force: rest.includes('--force') });
  console.log(JSON.stringify(stats, null, 2));
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
