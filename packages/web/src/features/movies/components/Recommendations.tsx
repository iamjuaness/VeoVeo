import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { getUserReviews } from "../../social/services/review";
import { tiffaraJson, TTL } from "../../../core/api/tiffaraClient";
import { genreLabel } from "../../../shared/lib/genres";
import { genreQueries, genreWeights, rankCandidates, topGenres, type Seen } from "../../../shared/lib/recommend";

interface Props {
  kind: "movie" | "series";
  watched: (Omit<Seen, "count" | "lastAt"> & { watchCount?: number; watchedAt?: string[] })[];
  /** ids already seen or saved; never recommended */
  exclude: string[];
}

const TYPES = {
  movie: ["MOVIE", "TV_MOVIE"],
  series: ["TV_SERIES", "TV_MINI_SERIES"],
};

/** "Recommended for you": titles from your top genres, found with api.tiffara.com /titles. */
export function Recommendations({ kind, watched, exclude }: Props) {
  const { data: reviews } = useQuery({ queryKey: ["reviews"], queryFn: getUserReviews, staleTime: 60_000 });

  const ratings = Object.fromEntries(
    (reviews ?? []).filter((r) => r.mediaType === kind).map((r) => [r.mediaId, r.rating]),
  );
  const seen: Seen[] = watched.map((w) => ({
    id: w.id,
    title: w.title,
    genres: w.genres,
    count: w.watchCount,
    lastAt: w.watchedAt?.at(-1),
  }));
  const weights = genreWeights(seen, ratings);
  const genres = topGenres(weights);
  const watchedKey = watched.map((w) => w.id).join(",");
  const ratingsKey = JSON.stringify(ratings);

  const { data: items = [] } = useQuery({
    queryKey: ["recommendations", kind, genres.join("|"), watchedKey, ratingsKey],
    enabled: genres.length > 0,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const types = TYPES[kind].map((t) => `types=${t}`).join("&");
      const pages = await Promise.all(
        genreQueries(genres).map((gs) =>
          tiffaraJson(
            `titles?${types}&${gs.map((g) => `genres=${encodeURIComponent(g)}`).join("&")}&minAggregateRating=7&minVoteCount=5000&sortBy=SORT_BY_POPULARITY`,
            TTL.list,
          ).catch(() => ({ titles: [] })),
        ),
      );
      const all = pages.flatMap((p) => p.titles ?? []).map((t: any) => ({
        id: t.id as string,
        title: (t.primaryTitle ?? t.originalTitle ?? "") as string,
        year: (t.startYear ?? 0) as number,
        poster: (t.primaryImage?.url ?? "/placeholder.svg") as string,
        genres: (t.genres ?? []) as string[],
        rating: (t.rating?.aggregateRating ?? 0) as number,
      }));
      return rankCandidates(all, weights, new Set(exclude), seen, ratings);
    },
  });

  if (items.length === 0) return null;
  return (
    <section aria-labelledby={`recs-${kind}`}>
      <h2 id={`recs-${kind}`} className="text-xl font-bold">Recomendadas para ti</h2>
      <p className="mb-3 text-sm text-muted-foreground">Según {genres.map(genreLabel).join(", ")}</p>
      <div className="scrollbar-hide flex gap-3 overflow-x-auto pb-1">
        {items.map(({ item: t, because }) => (
          <Link key={t.id} to={`/${kind}/${t.id}`} className="w-32 shrink-0 rounded-lg sm:w-36">
            <img src={t.poster} alt="" loading="lazy" className="aspect-2/3 w-full rounded-lg bg-muted object-cover" />
            <p className="mt-1 line-clamp-2 text-sm font-semibold">{t.title}</p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              {t.year || ""} <Star className="h-3 w-3 fill-highlight text-highlight" aria-hidden="true" /> {t.rating.toFixed(1)}
            </p>
            {because && <p className="line-clamp-1 text-xs text-muted-foreground">Porque viste {because}</p>}
          </Link>
        ))}
      </div>
    </section>
  );
}
