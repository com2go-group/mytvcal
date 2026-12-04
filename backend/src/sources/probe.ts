/**
 * Run on the server (the build sandbox cannot reach these sites) to check the live sources:
 *   npm run probe -w backend
 * It prints what it found and exits non-zero if something looks wrong. It does not touch the database.
 */
import { loadConfig } from '../config.js';
import { fetchMenuHtml, parseMenu } from './epguides.js';
import { pickMatch } from './match.js';
import { mapEpisode, mapShow, TvMazeClient } from './tvmaze.js';

async function main(): Promise<void> {
  const cfg = loadConfig({ DATABASE_URL: 'unused', ...process.env });
  let failed = false;

  const html = await fetchMenuHtml(cfg.EPGUIDES_MENU_URL, cfg.USER_AGENT);
  const entries = parseMenu(html, cfg.EPGUIDES_MENU_URL);
  console.log(`epguides: ${entries.length} shows parsed from ${cfg.EPGUIDES_MENU_URL}`);
  console.log('  sample:', entries.slice(0, 5).map((e) => `${e.title} [${e.slug}]`).join(' | '));
  if (entries.length < cfg.EPGUIDES_MIN_SHOWS) {
    console.error(`  PROBLEM: fewer than ${cfg.EPGUIDES_MIN_SHOWS}; the page layout probably differs from the parser's assumptions.`);
    failed = true;
  }

  const tv = new TvMazeClient({ baseUrl: cfg.TVMAZE_BASE_URL, userAgent: cfg.USER_AGENT });
  const step = Math.max(1, Math.floor(entries.length / 8));
  const samples = entries.filter((_, i) => i % step === 0).slice(0, 8);
  let matched = 0;
  for (const [i, entry] of samples.entries()) {
    const match = pickMatch(entry.title, await tv.searchShows(entry.title));
    console.log(`tvmaze: "${entry.title}" -> ${match ? `${match.name} (id ${match.id})` : 'no confident match'}`);
    if (!match) continue;
    matched++;
    if (i > 2) continue; // full detail for the first few only
    const show = mapShow(match);
    const episodes = (await tv.getEpisodes(match.id)).map(mapEpisode).filter((e) => e !== null);
    const timed = episodes.filter((e) => e.airsAt).length;
    console.log(`  ${show.network ?? 'no network'} (${show.countryCode ?? '?'}, ${show.timezone ?? 'no zone'}), ${show.genres.join('/')}, weight ${show.weight}`);
    console.log(`  ${episodes.length} episodes, ${timed} with an exact air time`);
  }
  console.log(`matched ${matched} of ${samples.length} sampled shows`);
  if (matched < samples.length / 2) failed = true;
  process.exitCode = failed ? 1 : 0;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
