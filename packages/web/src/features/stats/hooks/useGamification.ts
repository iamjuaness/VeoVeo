import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../auth/hooks/useAuth";
import { useMovies } from "../../movies/context/MoviesContext";
import { useSeries } from "../../series/context/SeriesContext";
import { useSocial } from "../../social/context/SocialContext";
import { getUserReviews } from "../../social/services/review";
import { computeGamification } from "../../../shared/utils/gamification";

/** Achievements, XP and level of the logged-in user. `ready` is false while the lists still load. */
export function useGamification() {
  const { user } = useAuth();
  const { moviesWatchedList, moviesWatchLaterList, statsLoading: moviesLoading } = useMovies();
  const { seriesWatchedList, seriesInProgressList, seriesWatchLaterList, statsLoading: seriesLoading } = useSeries();
  const { friends } = useSocial();
  const { data: reviews = [], isLoading: reviewsLoading } = useQuery({
    queryKey: ["userReviews"],
    queryFn: getUserReviews,
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  const game = useMemo(
    () =>
      computeGamification({
        movies: moviesWatchedList as any[],
        series: [...seriesWatchedList, ...seriesInProgressList] as any[],
        watchLaterMovies: moviesWatchLaterList.length,
        watchLaterSeries: seriesWatchLaterList.length,
        reviews: Array.isArray(reviews) ? reviews : [],
        friends: friends.length,
      }),
    [moviesWatchedList, moviesWatchLaterList, seriesWatchedList, seriesInProgressList, seriesWatchLaterList, reviews, friends],
  );

  return { game, ready: !!user && !moviesLoading && !seriesLoading && !reviewsLoading };
}
