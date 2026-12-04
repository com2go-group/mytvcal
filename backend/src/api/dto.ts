import { localParts } from '../lib/time.js';

export const pad2 = (n: number) => String(n).padStart(2, '0');

export function episodeCode(season: number, number: number | null): string {
  return number == null ? `S${pad2(season)} special` : `S${pad2(season)}E${pad2(number)}`;
}

export interface EpisodeRow {
  id: number;
  season: number;
  number: number | null;
  title: string;
  airdate: string;
  airs_at: Date | null;
  runtime: number | null;
}

export function episodeDto(e: EpisodeRow, timeZone?: string) {
  const now = Date.now();
  return {
    id: e.id,
    code: episodeCode(e.season, e.number),
    season: e.season,
    number: e.number,
    title: e.title,
    airdate: e.airdate,
    /** Exact UTC instant, or null when the air time is not known yet (then only `airdate` is meaningful). */
    airsAt: e.airs_at ? e.airs_at.toISOString() : null,
    timeKnown: e.airs_at !== null,
    runtime: e.runtime,
    /** The same instant on the viewer's own clock. */
    local: e.airs_at && timeZone ? localParts(e.airs_at, timeZone) : null,
    aired: e.airs_at ? e.airs_at.getTime() <= now : false,
  };
}

export interface ShowRow {
  id: number;
  title: string;
  status: string | null;
  genres: string[];
  country_code: string | null;
  country_name: string | null;
  network: string | null;
  premiered: string | null;
  recent_at: string | null;
  rating: string | null;
  weight: number | null;
  imdb_id: string | null;
  image_url: string | null;
}

export const SHOW_COLUMNS = `s.id, s.title, s.status, s.genres, s.country_code, s.country_name, s.network,
  to_char(s.premiered,'YYYY-MM-DD') AS premiered, to_char(s.recent_at,'YYYY-MM-DD') AS recent_at,
  s.rating, s.weight, s.imdb_id, s.image_url`;

export function showDto(s: ShowRow) {
  return {
    id: s.id,
    title: s.title,
    status: s.status,
    genres: s.genres,
    country: s.country_code ? { code: s.country_code, name: s.country_name } : null,
    network: s.network,
    premiered: s.premiered,
    recentAt: s.recent_at,
    rating: s.rating === null ? null : Number(s.rating),
    popularity: s.weight,
    imageUrl: s.image_url,
    imdbUrl: s.imdb_id ? `https://www.imdb.com/title/${s.imdb_id}/` : null,
    trailerUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${s.title} official trailer`)}`,
  };
}

/** SQL condition: the episode has not finished airing yet. Episodes with no air time count until the end of their date. */
export const NOT_YET_AIRED = `COALESCE(e.airs_at, (e.airdate + 1)::timestamptz) >= now()`;
