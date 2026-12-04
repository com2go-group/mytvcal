import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/api/app.js';
import { loadConfig } from '../src/config.js';
import { migrate } from '../src/db/migrate.js';
import { createPool, type Pool } from '../src/db/pool.js';
import { replaceEpisodes, upsertShow } from '../src/db/repo.js';
import type { EpisodeInput, ShowInput } from '../src/sources/tvmaze.js';

const url = process.env.TEST_DATABASE_URL;
const ADMIN = 'x'.repeat(40);

const show = (o: Partial<ShowInput> & { tvmazeId: number; title: string }): ShowInput => ({
  status: 'Running', genres: [], countryCode: null, countryName: null, timezone: null, network: null, language: 'English',
  premiered: '2020-01-01', rating: null, weight: null, imdbId: null, imageUrl: null, summary: null, tvmazeUpdated: 1, ...o,
});
const day = (n: number) => new Date(Date.now() + n * 86_400_000);
const ep = (id: number, n: number, airsAt: Date | null, o: Partial<EpisodeInput> = {}): EpisodeInput => ({
  tvmazeId: id, season: 1, number: n, title: `Ep ${n}`, type: 'regular',
  airdate: (airsAt ?? day(n)).toISOString().slice(0, 10), airsAt, runtime: 60, ...o,
});

describe.skipIf(!url)('API', () => {
  let pool: Pool;
  let app: FastifyInstance;
  let auth: { authorization: string };
  let showA = 0;
  let showB = 0;

  beforeAll(async () => {
    pool = createPool(url!);
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
    await migrate(pool);
    app = await buildApp({ pool, config: loadConfig({ DATABASE_URL: url!, PUBLIC_BASE_URL: 'https://api.test', ADMIN_TOKEN: ADMIN }) });
    showA = await upsertShow(pool, show({ tvmazeId: 1, title: 'Alpha Drama', genres: ['Drama', 'Crime'], countryCode: 'US', countryName: 'United States', weight: 95, imdbId: 'tt0000001', network: 'HBO' }), { tracked: true });
    showB = await upsertShow(pool, show({ tvmazeId: 2, title: 'Beta Comedy', genres: ['Comedy'], countryCode: 'GB', countryName: 'United Kingdom', weight: 50, premiered: '2026-01-01' }), { tracked: true });
    await upsertShow(pool, show({ tvmazeId: 3, title: 'Hidden', weight: 99 }), { tracked: false });
    await replaceEpisodes(pool, showA, [ep(10, 1, day(-1)), ep(11, 2, day(2)), ep(12, 3, null, { airdate: day(9).toISOString().slice(0, 10) })]);
  });
  afterAll(async () => {
    await app?.close();
    await pool?.end();
  });

  it('health', async () => {
    expect((await app.inject('/health')).json()).toEqual({ ok: true });
  });

  it('lists with filters and hides untracked shows', async () => {
    const all = (await app.inject('/v1/shows')).json();
    expect(all.total).toBe(2);
    expect(all.items.map((s: { title: string }) => s.title)).toEqual(['Alpha Drama', 'Beta Comedy']); // popular
    expect((await app.inject('/v1/shows?sort=recent')).json().items[0].title).toBe('Alpha Drama');
    expect((await app.inject('/v1/shows?genre=CRIME,horror')).json().items).toHaveLength(1);
    expect((await app.inject('/v1/shows?country=gb')).json().items[0].title).toBe('Beta Comedy');
    expect((await app.inject('/v1/shows?q=alp')).json().total).toBe(1);
    expect((await app.inject('/v1/shows?limit=500')).statusCode).toBe(400);
    expect((await app.inject('/v1/genres')).json().items.map((g: { name: string }) => g.name)).toContain('Comedy');
    expect((await app.inject('/v1/countries')).json().items).toHaveLength(2);
  });

  it('requires a device token', async () => {
    expect((await app.inject('/v1/me/follows')).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: '/v1/devices', payload: { timezone: 'Nope/Zone' } })).statusCode).toBe(400);
    const r = await app.inject({ method: 'POST', url: '/v1/devices', payload: { timezone: 'Europe/Paris', platform: 'ios' } });
    expect(r.statusCode).toBe(201);
    const body = r.json();
    expect(body.feedUrl).toMatch(/^https:\/\/api\.test\/calendar\/.+\.ics$/);
    auth = { authorization: `Bearer ${body.token}` };
    expect((await app.inject({ url: '/v1/me/follows', headers: { authorization: `Bearer ${body.deviceId}.wrong` } })).statusCode).toBe(401);
  });

  it('follow, upcoming in local time, show detail, calendar feed', async () => {
    const put = await app.inject({ method: 'PUT', url: `/v1/me/follows/${showA}`, headers: auth, payload: { notify: 'both', leadMinutes: 30, calendar: 'all' } });
    expect(put.statusCode).toBe(200);
    expect((await app.inject({ method: 'PUT', url: '/v1/me/follows/999999', headers: auth, payload: {} })).statusCode).toBe(404);
    expect((await app.inject({ method: 'PUT', url: `/v1/me/follows/${showA}`, headers: auth, payload: { leadMinutes: 99999 } })).statusCode).toBe(400);

    const follows = (await app.inject({ url: '/v1/me/follows', headers: auth })).json();
    expect(follows.items).toHaveLength(1);
    expect(follows.items[0].next.code).toBe('S01E02');

    const up = (await app.inject({ url: '/v1/me/upcoming?days=14', headers: auth })).json();
    expect(up.timezone).toBe('Europe/Paris');
    expect(up.items.map((e: { code: string }) => e.code)).toEqual(['S01E01', 'S01E02', 'S01E03']);
    expect(up.items[0].aired).toBe(true);
    expect(up.items[1].local.time).toMatch(/^\d\d:\d\d$/);
    expect(up.items[2].timeKnown).toBe(false);

    const detail = (await app.inject({ url: `/v1/shows/${showA}`, headers: auth })).json();
    expect(detail.imdbUrl).toBe('https://www.imdb.com/title/tt0000001/');
    expect(detail.following.notify).toBe('both');
    expect(detail.next.code).toBe('S01E02');
    expect((await app.inject(`/v1/shows/${showA}`)).json().following).toBeNull();
    expect((await app.inject('/v1/shows/424242')).statusCode).toBe(404);

    const me = (await app.inject({ url: '/v1/me', headers: auth })).json();
    const feed = await app.inject(new URL(me.feedUrl).pathname);
    expect(feed.statusCode).toBe(200);
    expect(feed.headers['content-type']).toContain('text/calendar');
    expect(feed.body).toContain('SUMMARY:Alpha Drama S01E02: Ep 2');
    expect(feed.body).toContain('TRIGGER:-PT30M');
    expect(feed.body).toContain('DTSTART;VALUE=DATE:'); // the episode without a time
    expect((await app.inject('/calendar/aaaaaaaaaaaaaaaaaaaaaaaa.ics')).statusCode).toBe(404);
  });

  it('records a schedule move, updates timezone, unfollows', async () => {
    const r = await replaceEpisodes(pool, showA, [ep(10, 1, day(-1)), ep(11, 2, day(4)), ep(12, 3, null, { airdate: day(9).toISOString().slice(0, 10) })]);
    expect(r.moved).toBe(1);
    const up = (await app.inject({ url: '/v1/me/upcoming', headers: auth })).json();
    expect(up.items.find((e: { code: string }) => e.code === 'S01E02').moved).toBe(true);

    expect((await app.inject({ method: 'PATCH', url: '/v1/me', headers: auth, payload: { timezone: 'Asia/Tokyo', pushToken: 'abc' } })).statusCode).toBe(200);
    expect((await app.inject({ url: '/v1/me', headers: auth })).json().timezone).toBe('Asia/Tokyo');
    // Some clients label an empty DELETE as JSON; that must still work.
    const del = await app.inject({ method: 'DELETE', url: `/v1/me/follows/${showA}`, headers: { ...auth, 'content-type': 'application/json' } });
    expect(del.statusCode).toBe(204);
    expect((await app.inject({ method: 'POST', url: '/v1/devices', headers: { 'content-type': 'application/json' }, payload: '{bad' })).statusCode).toBe(400);
    expect((await app.inject({ url: '/v1/me/follows', headers: auth })).json().items).toHaveLength(0);
    void showB;
  });

  it('admin: token-protected link manager, links appear on the show', async () => {
    const h = { authorization: `Bearer ${ADMIN}` };
    expect((await app.inject('/admin')).statusCode).toBe(200);
    expect((await app.inject({ url: '/admin/api/shows' })).statusCode).toBe(401);
    expect((await app.inject({ url: '/admin/api/shows', headers: { authorization: 'Bearer wrong' } })).statusCode).toBe(401);
    const list = (await app.inject({ url: '/admin/api/shows?q=alpha', headers: h })).json();
    expect(list.items[0].title).toBe('Alpha Drama');

    const bad = await app.inject({ method: 'POST', url: `/admin/api/shows/${showA}/links`, headers: h, payload: { label: 'x', url: 'javascript:alert(1)' } });
    expect(bad.statusCode).toBe(400);
    const ok = await app.inject({ method: 'POST', url: `/admin/api/shows/${showA}/links`, headers: h, payload: { kind: 'official', label: 'Official site', url: 'https://example.com/alpha' } });
    expect(ok.statusCode).toBe(201);

    const detail = (await app.inject(`/v1/shows/${showA}`)).json();
    expect(detail.links).toEqual([{ kind: 'official', label: 'Official site', url: 'https://example.com/alpha' }]);

    expect((await app.inject({ method: 'DELETE', url: `/admin/api/links/${ok.json().id}`, headers: h })).statusCode).toBe(204);
    expect((await app.inject(`/v1/shows/${showA}`)).json().links).toEqual([]);
  });
});
