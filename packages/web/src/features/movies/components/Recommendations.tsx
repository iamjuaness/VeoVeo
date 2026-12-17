import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Sparkles, Star } from "lucide-react";
import { getUserReviews } from "../../social/services/review";
import { tiffaraJson, TTL } from "../../../core/api/tiffaraClient";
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
  const navigate = useNavigate();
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
    <section className="mb-8">
      <h2 className="flex items-center gap-2 text-xl font-bold mb-3">
        <Sparkles className="w-5 h-5 text-primary" /> Recomendadas para ti
        <span className="text-xs font-normal text-muted-foreground">según {genres.join(", ")}</span>
      </h2>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
        {items.map(({ item: t, because }) => (
          <button
            key={t.id}
            onClick={() => navigate(`/${kind}/${t.id}`)}
            className="shrink-0 w-32 sm:w-36 text-left"
          >
            <img src={t.poster} alt={t.title} loading="lazy" className="w-full aspect-2/3 object-cover rounded-lg bg-muted" />
            <p className="mt-1 text-sm font-medium line-clamp-2">{t.title}</p>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              {t.year || ""} <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" /> {t.rating.toFixed(1)}
            </p>
            {because && <p className="text-[11px] text-muted-foreground line-clamp-1">Porque viste {because}</p>}
          </button>
        ))}
      </div>
    </section>
  );
}
