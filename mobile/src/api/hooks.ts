import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { FollowedShow, FollowSettings, Show, ShowDetail, ShowFilters, UpcomingItem } from './types';

const PAGE = 20;

export function useShows(filters: ShowFilters) {
  return useInfiniteQuery({
    queryKey: ['shows', filters],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams({ sort: filters.sort, limit: String(PAGE), offset: String(pageParam) });
      if (filters.q.trim()) p.set('q', filters.q.trim());
      if (filters.genres.length) p.set('genre', filters.genres.join(','));
      if (filters.countries.length) p.set('country', filters.countries.join(','));
      return api<{ total: number; items: Show[] }>(`/v1/shows?${p}`);
    },
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, pg) => n + pg.items.length, 0);
      return loaded < last.total ? loaded : undefined;
    },
  });
}

export const useGenres = () =>
  useQuery({ queryKey: ['genres'], staleTime: 3600_000, queryFn: () => api<{ items: { name: string; count: number }[] }>('/v1/genres') });

export const useCountries = () =>
  useQuery({
    queryKey: ['countries'],
    staleTime: 3600_000,
    queryFn: () => api<{ items: { code: string; name: string | null; count: number }[] }>('/v1/countries'),
  });

export const useShow = (id: number) =>
  useQuery({ queryKey: ['show', id], queryFn: () => api<ShowDetail>(`/v1/shows/${id}`) });

export const useFollows = () =>
  useQuery({ queryKey: ['follows'], queryFn: () => api<{ items: FollowedShow[] }>('/v1/me/follows') });

export const useUpcoming = (days = 30) =>
  useQuery({
    queryKey: ['upcoming', days],
    queryFn: () => api<{ timezone: string; items: UpcomingItem[] }>(`/v1/me/upcoming?days=${days}&pastDays=2`),
  });

export function useFollow(showId: number) {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['follows'] });
    void qc.invalidateQueries({ queryKey: ['upcoming'] });
    void qc.invalidateQueries({ queryKey: ['show', showId] });
  };
  const save = useMutation({
    mutationFn: (s: FollowSettings) => api(`/v1/me/follows/${showId}`, { method: 'PUT', body: JSON.stringify(s) }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: () => api(`/v1/me/follows/${showId}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
  return { save, remove };
}
