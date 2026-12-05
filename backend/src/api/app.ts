import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import type { Config } from '../config.js';
import type { Pool } from '../db/pool.js';
import { registerAdminRoutes } from './admin.js';
import { registerCalendarRoutes } from './routes/calendar.js';
import { registerMeRoutes } from './routes/me.js';
import { registerShowRoutes } from './routes/shows.js';

export async function buildApp(opts: { pool: Pool; config: Config; logger?: boolean }): Promise<FastifyInstance> {
  const { pool, config } = opts;
  const app = Fastify({ logger: opts.logger ?? false, trustProxy: true, bodyLimit: 64 * 1024 });

  // Accept an empty body with a JSON content type (DELETE/PUT sent by some clients) instead of rejecting it.
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    if (!body) return done(null, undefined);
    try {
      done(null, JSON.parse(body as string));
    } catch {
      done(Object.assign(new Error('Invalid JSON'), { statusCode: 400 }), undefined);
    }
  });

  const origins = config.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  await app.register(cors, { origin: origins.length ? origins : false });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      return reply.code(400).send({
        error: 'bad_request',
        message: 'Invalid request',
        issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) req.log.error(err);
    return reply.code(status).send({ error: status >= 500 ? 'internal_error' : 'bad_request', message: status >= 500 ? 'Something went wrong' : (err as Error).message });
  });

  app.get('/health', async (_req, reply) => {
    try {
      await pool.query('SELECT 1');
      return { ok: true };
    } catch {
      return reply.code(503).send({ ok: false });
    }
  });

  // Monitoring: 503 when the nightly episode sync has not succeeded for a day and a half (point an uptime check here).
  app.get('/health/jobs', async (_req, reply) => {
    const { rows } = await pool.query<{ age_hours: number | null }>(
      `SELECT extract(epoch FROM now() - max(finished_at)) / 3600 AS age_hours FROM job_runs WHERE job = 'sync-episodes' AND ok`,
    );
    const age = rows[0]?.age_hours ?? null;
    const ok = age !== null && age < 36;
    return reply.code(ok ? 200 : 503).send({ ok, lastSuccessfulSyncHoursAgo: age === null ? null : Math.round(age * 10) / 10 });
  });

  registerShowRoutes(app, pool, config);
  registerMeRoutes(app, pool, config);
  registerCalendarRoutes(app, pool);
  registerAdminRoutes(app, pool, config);
  return app;
}
