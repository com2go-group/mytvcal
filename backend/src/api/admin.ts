import { timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Config } from '../config.js';
import type { Pool } from '../db/pool.js';
import { ADMIN_HTML, ADMIN_JS } from './adminPage.js';

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

const linkBody = z.object({
  kind: z.enum(['official', 'watch', 'other']).default('official'),
  label: z.string().trim().min(1).max(60),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((u) => {
      try {
        const p = new URL(u);
        return p.protocol === 'https:' || p.protocol === 'http:';
      } catch {
        return false;
      }
    }, 'Must be a full http(s) address'),
});

/** Private admin area: a small web page plus a token-protected JSON API. Disabled unless ADMIN_TOKEN is set. */
export function registerAdminRoutes(app: FastifyInstance, pool: Pool, config: Config): void {
  const token = config.ADMIN_TOKEN;
  if (!token) return;

  const page = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'" };
  app.get('/admin', async (_req, reply) => reply.headers({ ...page, 'content-type': 'text/html; charset=utf-8' }).send(ADMIN_HTML));
  app.get('/admin/admin.js', async (_req, reply) => reply.headers({ ...page, 'content-type': 'text/javascript; charset=utf-8' }).send(ADMIN_JS));

  app.register(async (admin) => {
    admin.addHook('preHandler', async (req, reply) => {
      const given = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '';
      if (!safeEqual(given, token)) await reply.code(401).send({ error: 'unauthorized', message: 'Wrong admin token' });
    });

    admin.get('/admin/api/shows', async (req) => {
      const q = z
        .object({
          q: z.string().trim().max(100).default(''),
          limit: z.coerce.number().int().min(1).max(100).default(20),
          offset: z.coerce.number().int().min(0).max(100_000).default(0),
        })
        .parse(req.query);
      const { rows } = await pool.query<{ total: string }>(
        `SELECT s.id, s.title, s.network, s.premiered::text AS premiered,
                (SELECT count(*) FROM show_links l WHERE l.show_id = s.id)::int AS links,
                count(*) OVER() AS total
           FROM shows s
          WHERE s.tracked AND ($1 = '' OR strpos(lower(s.title), lower($1)) > 0)
          ORDER BY s.weight DESC NULLS LAST, s.title LIMIT $2 OFFSET $3`,
        [q.q, q.limit, q.offset],
      );
      return { total: rows[0] ? Number(rows[0].total) : 0, limit: q.limit, offset: q.offset, items: rows.map(({ total: _t, ...r }) => r) };
    });

    admin.get('/admin/api/shows/:id/links', async (req) => {
      const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params);
      const { rows } = await pool.query(`SELECT id, kind, label, url FROM show_links WHERE show_id = $1 ORDER BY id`, [id]);
      return { items: rows };
    });

    admin.post('/admin/api/shows/:id/links', async (req, reply) => {
      const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params);
      const body = linkBody.parse(req.body);
      const exists = await pool.query(`SELECT 1 FROM shows WHERE id = $1`, [id]);
      if (!exists.rowCount) return reply.code(404).send({ error: 'not_found', message: 'Show not found' });
      const { rows } = await pool.query(
        `INSERT INTO show_links (show_id, kind, label, url) VALUES ($1,$2,$3,$4)
         ON CONFLICT (show_id, url) DO UPDATE SET kind = EXCLUDED.kind, label = EXCLUDED.label RETURNING id, kind, label, url`,
        [id, body.kind, body.label, body.url],
      );
      return reply.code(201).send(rows[0]);
    });

    admin.delete('/admin/api/links/:id', async (req, reply) => {
      const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params);
      await pool.query(`DELETE FROM show_links WHERE id = $1`, [id]);
      return reply.code(204).send();
    });
  });
}
