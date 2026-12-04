import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Pool } from '../db/pool.js';

export interface Device {
  id: string;
  timezone: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    device?: Device;
  }
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export function newDeviceCredentials() {
  const id = randomUUID();
  const secret = randomBytes(32).toString('base64url');
  return {
    id,
    token: `${id}.${secret}`,
    tokenHash: sha256(secret),
    feedToken: randomBytes(24).toString('base64url'),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Resolves "Authorization: Bearer <deviceId>.<secret>" to a device, or null. */
export async function authenticate(pool: Pool, header: string | undefined): Promise<Device | null> {
  const m = /^Bearer ([^.\s]+)\.(\S+)$/.exec(header ?? '');
  if (!m || !UUID.test(m[1]!)) return null;
  const { rows } = await pool.query<{ id: string; token_hash: string; timezone: string }>(
    `SELECT id, token_hash, timezone FROM devices WHERE id = $1`,
    [m[1]],
  );
  const row = rows[0];
  if (!row) return null;
  const a = Buffer.from(row.token_hash, 'hex');
  const b = Buffer.from(sha256(m[2]!), 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  void pool.query(`UPDATE devices SET last_seen_at = now() WHERE id = $1 AND last_seen_at < now() - interval '1 hour'`, [row.id]);
  return { id: row.id, timezone: row.timezone };
}

export function requireDevice(pool: Pool) {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const device = await authenticate(pool, req.headers.authorization);
    if (!device) {
      await reply.code(401).send({ error: 'unauthorized', message: 'Missing or invalid device token' });
      return;
    }
    req.device = device;
  };
}
