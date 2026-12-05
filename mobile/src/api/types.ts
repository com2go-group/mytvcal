export interface Episode {
  id: number;
  code: string;
  season: number;
  number: number | null;
  title: string;
  airdate: string;
  airsAt: string | null;
  timeKnown: boolean;
  runtime: number | null;
  local: { date: string; time: string } | null;
  aired: boolean;
}

export type NotifyMode = 'before' | 'after' | 'both' | 'off';
export type CalendarMode = 'none' | 'next' | 'all';

export interface FollowSettings {
  notify: NotifyMode;
  leadMinutes: number;
  calendar: CalendarMode;
}

export interface Show {
  id: number;
  title: string;
  status: string | null;
  genres: string[];
  country: { code: string; name: string | null } | null;
  network: string | null;
  premiered: string | null;
  recentAt: string | null;
  rating: number | null;
  popularity: number | null;
  imageUrl: string | null;
  imdbUrl: string | null;
  trailerUrl: string;
}

export interface ShowLink {
  kind: 'official' | 'watch' | 'other';
  label: string;
  url: string;
}

export interface ShowDetail extends Show {
  summary: string | null;
  links: ShowLink[];
  next: Episode | null;
  upcoming: Episode[];
  following: FollowSettings | null;
}

export interface FollowedShow extends Show {
  following: FollowSettings;
  next: Episode | null;
}

export interface UpcomingItem extends Episode {
  show: { id: number; title: string; imageUrl: string | null; network: string | null };
  following: FollowSettings;
  moved: boolean;
}

export interface ShowFilters {
  q: string;
  genres: string[];
  countries: string[];
  sort: 'popular' | 'recent';
}

export interface WatchProvider {
  id: number;
  name: string;
  logoUrl: string | null;
  type: 'stream' | 'rent' | 'buy';
}

export interface WatchInfo {
  enabled: boolean;
  region: string;
  link: string | null;
  providers: WatchProvider[];
  attribution: string;
}
