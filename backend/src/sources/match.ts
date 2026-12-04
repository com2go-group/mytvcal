import type { TvMazeShow } from './tvmaze.js';

/** "Doctor Who (2005)" -> "doctor who"; strips accents, punctuation and a trailing year or country tag. */
export function normalizeTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\((?:\d{4}|us|uk|au|ca|nz)\)\s*$/i, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function bigrams(s: string): string[] {
  const t = s.replace(/\s+/g, '');
  const out: string[] = [];
  for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2));
  return out;
}

/** Sørensen–Dice similarity of two normalised titles, 0..1. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const x = bigrams(a);
  const y = bigrams(b);
  if (!x.length || !y.length) return 0;
  const counts = new Map<string, number>();
  for (const g of x) counts.set(g, (counts.get(g) ?? 0) + 1);
  let overlap = 0;
  for (const g of y) {
    const n = counts.get(g) ?? 0;
    if (n > 0) {
      overlap++;
      counts.set(g, n - 1);
    }
  }
  return (2 * overlap) / (x.length + y.length);
}

/**
 * Chooses the TVmaze show that an epguides title refers to, or null if nothing is a confident match.
 * Several shows can share a name (remakes), so among exact matches prefer one that is still running, then the more popular.
 */
export function pickMatch(title: string, candidates: { score: number; show: TvMazeShow }[]): TvMazeShow | null {
  const wanted = normalizeTitle(title);
  if (!wanted) return null;
  const scored = candidates
    .map((c) => ({ show: c.show, sim: similarity(wanted, normalizeTitle(c.show.name)) }))
    .filter((c) => c.sim >= 0.92);
  if (!scored.length) return null;
  const exact = scored.filter((c) => c.sim === 1);
  const pool = exact.length ? exact : scored;
  pool.sort((a, b) => {
    const running = Number(b.show.status === 'Running') - Number(a.show.status === 'Running');
    if (running) return running;
    return (b.show.weight ?? 0) - (a.show.weight ?? 0);
  });
  return pool[0]!.show;
}
