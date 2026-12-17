export interface Seen {
  id: string;
  title?: string;
  genres: string[];
  /** times watched (movies only) */
  count?: number;
  /** ISO date of the last view */
  lastAt?: string;
}
export interface Candidate {
  id: string;
  genres: string[];
  rating: number;
}
export interface Ranked<T> {
  item: T;
  /** seen title that best explains the match */
  because?: string;
}

const UNRATED_WEIGHT = 0.5;
const RECENT_MS = 90 * 24 * 60 * 60 * 1000;

/** Affinity of one seen title: review 10 → +1, 5 → 0, 0 → -1; unreviewed 0.5. Rewatches and recent views weigh more. */
export function seenWeight(s: Seen, rating: number | undefined, now = Date.now()): number {
  const base = rating === undefined ? UNRATED_WEIGHT : Math.max(-1, Math.min(1, (rating - 5) / 5));
  const rewatch = 1 + 0.25 * Math.min(Math.max((s.count ?? 1) - 1, 0), 3);
  const last = s.lastAt ? Date.parse(s.lastAt) : NaN;
  const recent = now - last < RECENT_MS ? 1.3 : 1;
  return base * rewatch * (base > 0 ? recent : 1);
}

/** Genre affinity: sum of seenWeight over seen titles; disliked genres end up negative. */
export function genreWeights(seen: Seen[], ratings: Record<string, number>, now = Date.now()): Map<string, number> {
  const w = new Map<string, number>();
  for (const s of seen) {
    const x = seenWeight(s, ratings[s.id], now);
    for (const g of s.genres) w.set(g, (w.get(g) ?? 0) + x);
  }
  return w;
}

export function topGenres(weights: Map<string, number>, n = 3): string[] {
  return [...weights.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map(([g]) => g);
}

/** Genre filters to query: the top genre alone plus every pair (the API ANDs repeated genres). */
export function genreQueries(top: string[]): string[][] {
  const pairs: string[][] = [];
  for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) pairs.push([top[i], top[j]]);
  return top.length ? [[top[0]], ...pairs] : [];
}

/** Ranks by genre affinity (shared genres add, disliked ones subtract) normalised by genre count, plus a public-rating bonus. */
export function rankCandidates<T extends Candidate>(
  candidates: T[],
  weights: Map<string, number>,
  exclude: Set<string>,
  seen: Seen[] = [],
  ratings: Record<string, number> = {},
  limit = 12,
  now = Date.now(),
): Ranked<T>[] {
  const dup = new Set<string>();
  const liked = seen
    .map((s) => ({ s, w: seenWeight(s, ratings[s.id], now) }))
    .filter((x) => x.w > 0 && x.s.title);
  const used = new Map<string, number>();
  return candidates
    .filter((c) => !exclude.has(c.id) && !dup.has(c.id) && dup.add(c.id))
    .map((c) => ({
      c,
      score: c.genres.reduce((s, g) => s + (weights.get(g) ?? 0), 0) / Math.sqrt(c.genres.length || 1) + (c.rating || 0) / 5,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ c }) => {
      // each seen title explains fewer matches the more it was already used, so labels vary
      let because: string | undefined;
      let best = 0;
      for (const { s, w } of liked) {
        const overlap = s.genres.filter((g) => c.genres.includes(g)).length;
        const v = (overlap * w) / (1 + (used.get(s.title!) ?? 0));
        if (v > best) {
          best = v;
          because = s.title;
        }
      }
      if (because) used.set(because, (used.get(because) ?? 0) + 1);
      return { item: c, because };
    });
}
