import { z } from 'zod';

/* ------------------------------------------------------------------ schemas (lenient: TVmaze may add fields) */

const country = z
  .object({ name: z.string().nullish(), code: z.string().nullish(), timezone: z.string().nullish() })
  .nullish();
const channel = z.object({ name: z.string(), country }).nullish();

export const tvmazeShowSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  language: z.string().nullish(),
  genres: z.array(z.string()).default([]),
  status: z.string().nullish(),
  premiered: z.string().nullish(),
  rating: z.object({ average: z.number().nullish() }).nullish(),
  weight: z.number().nullish(),
  network: channel,
  webChannel: channel,
  externals: z.object({ imdb: z.string().nullish() }).nullish(),
  image: z.object({ medium: z.string().nullish(), original: z.string().nullish() }).nullish(),
  summary: z.string().nullish(),
  updated: z.number().nullish(),
});

export const tvmazeEpisodeSchema = z.object({
  id: z.number().int(),
  name: z.string().nullish(),
  season: z.number().int(),
  number: z.number().int().nullish(),
  type: z.string().nullish(),
  airdate: z.string().nullish(),
  airtime: z.string().nullish(),
  airstamp: z.string().nullish(),
  runtime: z.number().int().nullish(),
});

export type TvMazeShow = z.infer<typeof tvmazeShowSchema>;
export type TvMazeEpisode = z.infer<typeof tvmazeEpisodeSchema>;

/* ------------------------------------------------------------------ our own shapes */

export interface ShowInput {
  tvmazeId: number;
  title: string;
  status: string | null;
  genres: string[];
  countryCode: string | null;
  countryName: string | null;
  timezone: string | null;
  network: string | null;
  language: string | null;
  premiered: string | null;
  rating: number | null;
  weight: number | null;
  imdbId: string | null;
  imageUrl: string | null;
  summary: string | null;
  tvmazeUpdated: number | null;
}

export interface EpisodeInput {
  tvmazeId: number;
  season: number;
  number: number | null;
  title: string;
  type: string;
  airdate: string; // YYYY-MM-DD, in the network's own zone
  airsAt: Date | null; // exact instant, null when TVmaze has no air time yet
  runtime: number | null;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function stripHtml(html: string | null | undefined): string | null {
  if (!html) return null;
  const text = html
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
  return text || null;
}

export function mapShow(raw: TvMazeShow): ShowInput {
  const ch = raw.network ?? raw.webChannel ?? null;
  const c = ch?.country ?? null;
  return {
    tvmazeId: raw.id,
    title: raw.name,
    status: raw.status ?? null,
    genres: raw.genres,
    countryCode: c?.code?.toUpperCase() ?? null,
    countryName: c?.name ?? null,
    timezone: c?.timezone ?? null,
    network: ch?.name ?? null,
    language: raw.language ?? null,
    premiered: raw.premiered && ISO_DATE.test(raw.premiered) ? raw.premiered : null,
    rating: raw.rating?.average ?? null,
    weight: raw.weight != null ? Math.round(raw.weight) : null,
    imdbId: raw.externals?.imdb ?? null,
    imageUrl: raw.image?.original ?? raw.image?.medium ?? null,
    summary: stripHtml(raw.summary),
    tvmazeUpdated: raw.updated ?? null,
  };
}

/** Returns null for episodes without a date yet ("TBA"). The exact instant is only trusted when TVmaze has an air time. */
export function mapEpisode(raw: TvMazeEpisode): EpisodeInput | null {
  if (!raw.airdate || !ISO_DATE.test(raw.airdate)) return null;
  let airsAt: Date | null = null;
  if (raw.airtime && raw.airstamp) {
    const d = new Date(raw.airstamp);
    if (!Number.isNaN(d.getTime())) airsAt = d;
  }
  return {
    tvmazeId: raw.id,
    season: raw.season,
    number: raw.number ?? null,
    title: raw.name?.trim() || `Episode ${raw.number ?? '?'}`,
    type: raw.type ?? 'regular',
    airdate: raw.airdate,
    airsAt,
    runtime: raw.runtime ?? null,
  };
}

/* ------------------------------------------------------------------ client */

export interface TvMazeClientOptions {
  baseUrl: string;
  userAgent: string;
  fetchFn?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  /** TVmaze allows 20 calls per 10 seconds per IP; one every 550 ms stays safely under. */
  minIntervalMs?: number;
  maxRetries?: number;
}

export class TvMazeError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export class TvMazeClient {
  private readonly fetchFn: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly minIntervalMs: number;
  private readonly maxRetries: number;
  private lastRequestAt = 0;

  constructor(private readonly opts: TvMazeClientOptions) {
    this.fetchFn = opts.fetchFn ?? fetch;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.minIntervalMs = opts.minIntervalMs ?? 550;
    this.maxRetries = opts.maxRetries ?? 4;
  }

  /** GET with pacing and retries. Returns null on 404. */
  private async getJson(path: string): Promise<unknown | null> {
    const url = this.opts.baseUrl.replace(/\/$/, '') + path;
    for (let attempt = 0; ; attempt++) {
      const wait = this.lastRequestAt + this.minIntervalMs - Date.now();
      if (wait > 0) await this.sleep(wait);
      this.lastRequestAt = Date.now();

      let res: Response | undefined;
      let failure: string | undefined;
      try {
        res = await this.fetchFn(url, { headers: { 'user-agent': this.opts.userAgent, accept: 'application/json' } });
      } catch (err) {
        failure = (err as Error).message;
      }

      if (res?.ok) return res.json();
      if (res?.status === 404) return null;

      const retryable = !res || res.status === 429 || res.status >= 500;
      if (!retryable || attempt >= this.maxRetries) {
        throw new TvMazeError(`TVmaze ${path} failed: ${res ? `HTTP ${res.status}` : failure}`, res?.status);
      }
      const retryAfter = Number(res?.headers.get('retry-after'));
      await this.sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt);
    }
  }

  async getShow(id: number): Promise<TvMazeShow | null> {
    const json = await this.getJson(`/shows/${id}`);
    return json === null ? null : tvmazeShowSchema.parse(json);
  }

  /** One page (250 shows, by id) of TVmaze's full show index. Returns null once past the last page. */
  async getShowPage(page: number): Promise<TvMazeShow[] | null> {
    const json = await this.getJson(`/shows?page=${page}`);
    if (json === null) return null;
    return z
      .array(z.unknown())
      .parse(json)
      .flatMap((raw) => {
        const parsed = tvmazeShowSchema.safeParse(raw);
        return parsed.success ? [parsed.data] : [];
      });
  }

  async getEpisodes(showId: number): Promise<TvMazeEpisode[]> {
    const json = await this.getJson(`/shows/${showId}/episodes`);
    return json === null ? [] : z.array(tvmazeEpisodeSchema).parse(json);
  }

  async searchShows(query: string): Promise<{ score: number; show: TvMazeShow }[]> {
    const json = await this.getJson(`/search/shows?q=${encodeURIComponent(query)}`);
    return json === null ? [] : z.array(z.object({ score: z.number(), show: tvmazeShowSchema })).parse(json);
  }

  async lookupByImdb(imdbId: string): Promise<TvMazeShow | null> {
    const json = await this.getJson(`/lookup/shows?imdb=${encodeURIComponent(imdbId)}`);
    return json === null ? null : tvmazeShowSchema.parse(json);
  }

  /** TVmaze show id -> last-updated epoch, for everything that changed in the last day. */
  async getUpdates(since: 'day' | 'week' | 'month' = 'day'): Promise<Record<string, number>> {
    const json = await this.getJson(`/updates/shows?since=${since}`);
    return json === null ? {} : z.record(z.string(), z.number()).parse(json);
  }
}
