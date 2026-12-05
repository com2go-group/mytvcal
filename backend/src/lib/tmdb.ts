export interface WatchProvider {
  id: number;
  name: string;
  logoUrl: string | null;
  type: 'stream' | 'rent' | 'buy';
}
export interface WatchInfo {
  /** JustWatch page for this title and country, from TMDB. Opening it is how users reach the services. */
  link: string | null;
  providers: WatchProvider[];
}

const LOGO = 'https://image.tmdb.org/t/p/w92';

interface RawProvider {
  provider_id: number;
  provider_name: string;
  logo_path?: string | null;
}
interface RawRegion {
  link?: string;
  flatrate?: RawProvider[];
  free?: RawProvider[];
  ads?: RawProvider[];
  rent?: RawProvider[];
  buy?: RawProvider[];
}

/** Pure: turns TMDB's watch/providers entry for one country into our compact shape (streaming first, no duplicates). */
export function parseRegion(r: RawRegion | undefined): WatchInfo {
  if (!r) return { link: null, providers: [] };
  const seen = new Set<number>();
  const out: WatchProvider[] = [];
  const add = (list: RawProvider[] | undefined, type: WatchProvider['type']) => {
    for (const p of list ?? []) {
      if (seen.has(p.provider_id)) continue;
      seen.add(p.provider_id);
      out.push({ id: p.provider_id, name: p.provider_name, logoUrl: p.logo_path ? `${LOGO}${p.logo_path}` : null, type });
    }
  };
  add(r.flatrate, 'stream');
  add(r.free, 'stream');
  add(r.ads, 'stream');
  add(r.rent, 'rent');
  add(r.buy, 'buy');
  return { link: r.link ?? null, providers: out };
}

export class TmdbClient {
  constructor(private key: string, private fetchFn: typeof fetch = fetch) {}

  private async get<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    const url = new URL(`https://api.themoviedb.org/3${path}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const headers: Record<string, string> = { accept: 'application/json' };
    // Long values are the v4 "read access token"; short ones are the v3 API key.
    if (this.key.length > 60) headers.authorization = `Bearer ${this.key}`;
    else url.searchParams.set('api_key', this.key);
    const res = await this.fetchFn(url, { headers, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`TMDB ${res.status}`);
    return (await res.json()) as T;
  }

  /** Finds the TV series by IMDb id, then reads where it can be watched in `region` (ISO country code). */
  async watch(imdbId: string, region: string): Promise<WatchInfo> {
    const found = await this.get<{ tv_results?: { id: number }[] }>(`/find/${encodeURIComponent(imdbId)}`, { external_source: 'imdb_id' });
    const tvId = found.tv_results?.[0]?.id;
    if (!tvId) return { link: null, providers: [] };
    const res = await this.get<{ results?: Record<string, RawRegion> }>(`/tv/${tvId}/watch/providers`);
    return parseRegion(res.results?.[region]);
  }
}
