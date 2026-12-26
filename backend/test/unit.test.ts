import { describe, expect, it } from 'vitest';
import { buildCalendar, escapeText, foldLine } from '../src/lib/ics.js';
import { isValidTimeZone, localParts } from '../src/lib/time.js';
import { parseMenu } from '../src/sources/epguides.js';
import { parseRegion } from '../src/lib/tmdb.js';
import { buildMessages } from '../src/jobs/sendPush.js';
import { isWatchable } from '../src/jobs/syncCatalog.js';
import { normalizeTitle, similarity } from '../src/sources/match.js';
import { mapEpisode, mapShow, tvmazeEpisodeSchema, tvmazeShowSchema } from '../src/sources/tvmaze.js';

describe('ics', () => {
  it('escapes and folds', () => {
    expect(escapeText('a,b;c\nd')).toBe(String.raw`a\,b\;c\nd`);
    const folded = foldLine('X:' + 'é'.repeat(100));
    for (const l of folded.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toBe('X:' + 'é'.repeat(100));
  });
  it('builds timed, all-day and alarm events', () => {
    const out = buildCalendar({
      name: 'T',
      now: new Date('2026-01-01T00:00:00Z'),
      events: [
        { uid: 'a@x', summary: 'Show S01E01', start: new Date('2026-02-01T02:00:00Z'), updatedAt: new Date('2026-01-01T00:00:00Z'), alarmMinutesBefore: 30, durationMinutes: 60 },
        { uid: 'b@x', summary: 'TBA', start: '2026-02-02', updatedAt: new Date('2026-01-01T00:00:00Z') },
      ],
    });
    expect(out).toContain('DTSTART:20260201T020000Z');
    expect(out).toContain('DTEND:20260201T030000Z');
    expect(out).toContain('TRIGGER:-PT30M');
    expect(out).toContain('DTSTART;VALUE=DATE:20260202');
    expect(out).toContain('DTEND;VALUE=DATE:20260203');
    expect(out.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});

describe('time', () => {
  it('converts to local', () => {
    expect(isValidTimeZone('Europe/Paris')).toBe(true);
    expect(isValidTimeZone('Mars/Base')).toBe(false);
    expect(localParts(new Date('2026-02-01T02:00:00Z'), 'America/New_York')).toEqual({ date: '2026-01-31', time: '21:00' });
  });
});

describe('epguides', () => {
  it('parses show links only', () => {
    const html = `<a href="/Severance/">Severance</a> <a href="https://epguides.com/menu/">Menu</a>
      <a href="/Dark/">Dark &amp; Stormy</a> <a href="https://other.com/x/">x</a> <a href="/Severance/">dup</a> <a href="/a/b/">deep</a>`;
    expect(parseMenu(html, 'https://epguides.com/menu/current.shtml')).toEqual([
      { slug: 'Severance', title: 'Severance' },
      { slug: 'Dark', title: 'Dark & Stormy' },
    ]);
  });
});

describe('epguides strict layout', () => {
  it('ignores header links when list items are present', () => {
    const items = Array.from({ length: 12 }, (_, i) => `<li><b><a href="../Show${i}/">Show ${i}</a></b><span>&nbsp;(HBO)</span></li>`).join('');
    const html = `<p><a href="../grid/">epguides.com/grid</a> <a href="../fallgrid/">epguides.com/fallgrid</a></p><ul>${items}${items}</ul>`;
    const out = parseMenu(html, 'https://epguides.com/menu/current.shtml');
    expect(out).toHaveLength(12);
    expect(out[0]).toEqual({ slug: 'Show0', title: 'Show 0' });
  });
});

describe('match', () => {
  it('normalises and scores', () => {
    expect(normalizeTitle('The Office (US)')).toBe('the office');
    expect(similarity('Severance', 'Severance')).toBe(1);
    expect(similarity('Severance', 'Breaking Bad')).toBeLessThan(0.3);
  });
});

describe('tvmaze mapping', () => {
  it('maps a show', () => {
    const s = mapShow(tvmazeShowSchema.parse({
      id: 1, name: 'X', status: 'Running', genres: ['Drama'], premiered: '2020-01-02', weight: 97.4,
      rating: { average: 8.1 }, externals: { imdb: 'tt1' }, summary: '<p>Hi &amp; bye</p>',
      network: { name: 'HBO', country: { code: 'us', name: 'United States', timezone: 'America/New_York' } },
    }));
    expect(s).toMatchObject({ countryCode: 'US', timezone: 'America/New_York', weight: 97, imdbId: 'tt1', summary: 'Hi & bye' });
  });
  it('episodes: exact time only when airtime known', () => {
    const base = { id: 5, name: 'E', season: 1, number: 2, airdate: '2026-03-01', runtime: 60 };
    const timed = mapEpisode(tvmazeEpisodeSchema.parse({ ...base, airtime: '21:00', airstamp: '2026-03-02T02:00:00+00:00' }));
    expect(timed?.airsAt?.toISOString()).toBe('2026-03-02T02:00:00.000Z');
    const untimed = mapEpisode(tvmazeEpisodeSchema.parse({ ...base, airtime: '', airstamp: '2026-03-01T12:00:00+00:00' }));
    expect(untimed?.airsAt).toBeNull();
    expect(mapEpisode(tvmazeEpisodeSchema.parse({ ...base, airdate: null }))).toBeNull();
  });
});

describe('watch providers', () => {
  it('orders streaming first and removes duplicates', () => {
    const r = parseRegion({
      link: 'https://www.themoviedb.org/tv/1/watch?locale=GB',
      buy: [{ provider_id: 2, provider_name: 'Apple TV', logo_path: '/a.jpg' }],
      flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg' }, { provider_id: 2, provider_name: 'Apple TV' }],
    });
    expect(r.providers.map((p) => [p.name, p.type])).toEqual([['Netflix', 'stream'], ['Apple TV', 'stream']]);
    expect(r.providers[0]!.logoUrl).toBe('https://image.tmdb.org/t/p/w92/n.jpg');
    expect(r.link).toContain('themoviedb.org');
  });
  it('is empty for a country without data', () => {
    expect(parseRegion(undefined)).toEqual({ link: null, providers: [] });
  });
});

describe('push messages', () => {
  const base = { device_id: 'd1', push_token: 'T', timezone: 'Asia/Tokyo', show_id: 5, show_title: 'Show', season: 1, number: 2, new_airdate: '2026-12-25', new_airs_at: new Date('2026-12-25T01:00:00Z') };
  it('uses the newest change per device and episode, in the device time zone', () => {
    const m = buildMessages([
      { ...base, change_id: '1', episode_id: 9, new_airs_at: new Date('2026-12-20T01:00:00Z') },
      { ...base, change_id: '2', episode_id: 9 },
    ]);
    expect(m).toHaveLength(1);
    expect(m[0]!.title).toBe('Show · S01E02');
    expect(m[0]!.body).toBe('Air time changed: now Fri 25 Dec at 10:00'); // 01:00 UTC = 10:00 in Tokyo
  });
  it('words date-only changes without a time', () => {
    const m = buildMessages([{ ...base, change_id: '3', episode_id: 10, new_airs_at: null }]);
    expect(m[0]!.body).toBe('Air time changed: now Fri 25 Dec');
  });
});

describe('catalog filter', () => {
  it('lists shows that can be watched, ended or not', () => {
    expect(isWatchable({ status: 'Ended', premiered: '2008-01-20' })).toBe(true);
    expect(isWatchable({ status: 'Running', premiered: null })).toBe(true);
    expect(isWatchable({ status: 'To Be Determined', premiered: '2019-03-01' })).toBe(true);
    expect(isWatchable({ status: 'In Development', premiered: null })).toBe(false);
    expect(isWatchable({ status: 'Ended', premiered: null })).toBe(false);
  });
});
