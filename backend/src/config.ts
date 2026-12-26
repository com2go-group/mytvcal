import { z } from 'zod';

const bool = z
  .enum(['true', 'false'])
  .default('true')
  .transform((v) => v === 'true');

const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  /** Public address of the API, used to build the personal calendar-feed URL. */
  PUBLIC_BASE_URL: z.url().default('http://localhost:3000'),
  CORS_ORIGINS: z.string().default(''),
  /** Secret for the /admin pages. Unset = admin disabled. Use a long random value (32+ characters). */
  ADMIN_TOKEN: z.string().min(32, 'ADMIN_TOKEN must be at least 32 characters').optional().or(z.literal('').transform(() => undefined)),

  /** Optional: TMDB API key or read-access token, enables "Where to watch" (data from JustWatch). Unset = feature hidden. */
  TMDB_API_KEY: z.string().optional().or(z.literal('').transform(() => undefined)),
  EXPO_PUSH_URL: z.url().default('https://exp.host/--/api/v2/push/send'),

  TVMAZE_BASE_URL: z.url().default('https://api.tvmaze.com'),
  EPGUIDES_MENU_URL: z.url().default('https://epguides.com/menu/current.shtml'),
  /** Identifies us politely to the sites we read. */
  USER_AGENT: z.string().default('myTVcal/0.1 (+https://mytvcal.app)'),
  /** Parsing fewer shows than this from epguides means its layout changed: fail loudly instead of syncing nothing. */
  EPGUIDES_MIN_SHOWS: z.coerce.number().int().nonnegative().default(50),

  SCHEDULER_ENABLED: bool,
  CRON_SYNC_SHOW_LIST: z.string().default('0 2 * * *'),
  CRON_SYNC_CATALOG: z.string().default('0 1 * * 0'),
  /** Catalog shows with a TVmaze popularity weight below this are skipped (0 = list everything watchable). */
  CATALOG_MIN_WEIGHT: z.coerce.number().int().nonnegative().default(0),
  CRON_SYNC_EPISODES: z.string().default('30 2 * * *'),
  CRON_SEND_PUSH: z.string().default('*/15 * * * *'),
  CRON_TIMEZONE: z.string().default('UTC'),
});

export type Config = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('\n  ');
    throw new Error(`Invalid configuration:\n  ${problems}`);
  }
  return parsed.data;
}
