import { useState, useEffect, useRef } from "react";
import {
  ChevronDown,
  ChevronUp,
  Calendar,
  Clock,
  Star,
  Plus,
  Loader2,
} from "lucide-react";
import { Button } from "../../../shared/components/ui/button";
import { Badge } from "../../../shared/components/ui/badge";
import { Checkbox } from "../../../shared/components/ui/checkbox";
import { Progress } from "../../../shared/components/ui/progress";
import type { Season, Episode } from "../../../interfaces/Series";
import { getSeasonEpisodes } from "../services/imdb";
import {
  toggleEpisodeWatchedApi,
  getSeriesProgressApi,
  markSeasonWatchedApi,
} from "../services/series";
import { useAuth } from "../../auth/hooks/useAuth";
import { useSeries } from "../context/SeriesContext";
import { numberSpecials } from "../utils/specials";

interface Props {
  seriesId: string;
  season: Season;
  seasonNumber: number;
  onProgressChange?: () => void;
  initialWatchedEpisodes?: WatchedEpisode[];
}

interface WatchedEpisode {
  seasonNumber: number;
  episodeNumber: number;
  watchedAt: Date;
  count?: number;
}

export function SeasonAccordion({
  seriesId,
  season,
  seasonNumber,
  onProgressChange,
  initialWatchedEpisodes,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loading, setLoading] = useState(false);
  // Initialize with passed prop, fallback to empty
  const [watchedEpisodes, setWatchedEpisodes] = useState<WatchedEpisode[]>(
    initialWatchedEpisodes || []
  );
  const { user } = useAuth();
  const { reportManualUpdate } = useSeries();
  const lastUpdateRef = useRef<number>(0);

  // New loading states for feedback
  const [loadingEpisodes, setLoadingEpisodes] = useState<{
    [key: number]: boolean;
  }>({});
  const [isProcessingSeason, setIsProcessingSeason] = useState(false);

  // Initialize with metadata count, updated by API fetch
  const [totalEpisodesCount, setTotalEpisodesCount] = useState<number>(
    season.episodeCount || 0
  );

  useEffect(() => {
    if (isOpen && episodes.length === 0) {
      // Auto-load ALL episodes with pagination
      const loadAllEpisodes = async () => {
        setLoading(true);
        let allEpisodes: any[] = [];
        let currentPageToken: string | undefined = undefined;

        try {
          do {
            const data = await getSeasonEpisodes(
              seriesId,
              season.season,
              currentPageToken
            );

            if (data.episodes) {
              allEpisodes.push(...data.episodes);
              setTotalEpisodesCount(data.totalCount);
              currentPageToken = data.nextPageToken;
            } else {
              // Fallback: old format returns episodes array directly
              allEpisodes = Array.isArray(data) ? data : [];
              break;
            }
          } while (currentPageToken);

          setEpisodes(seasonNumber === 0 ? numberSpecials(allEpisodes) : allEpisodes);
        } catch (err) {
          console.error("Error loading episodes:", err);
        } finally {
          setLoading(false);
        }
      };

      loadAllEpisodes();
    }
  }, [isOpen, seriesId, season.season]);

  // Sync with prop updates if they change
  useEffect(() => {
    // Only update from props if we haven't made a local update in the last 5 seconds
    const now = Date.now();
    if (initialWatchedEpisodes && now - lastUpdateRef.current > 5000) {
      setWatchedEpisodes(initialWatchedEpisodes);
    }
  }, [initialWatchedEpisodes]);

  const getWatchedEpisodeData = (episodeNumber: number) => {
    return watchedEpisodes.find(
      (ep) =>
        ep.seasonNumber === seasonNumber && ep.episodeNumber === episodeNumber
    );
  };

  const toggleEpisodeWatched = async (episodeNumber: number, force = false) => {
    if (!user || !seriesId) return;
    reportManualUpdate();
    lastUpdateRef.current = Date.now();

    const existingEp = getWatchedEpisodeData(episodeNumber);
    const isCurrentlyWatched = !!existingEp;

    // Optimistic update
    if (force) {
      // Increment
      setWatchedEpisodes((prev) =>
        prev.map((ep) =>
          ep.seasonNumber === seasonNumber && ep.episodeNumber === episodeNumber
            ? { ...ep, count: (ep.count || 1) + 1, watchedAt: new Date() }
            : ep
        )
      );
    } else if (isCurrentlyWatched) {
      // Remove
      setWatchedEpisodes((prev) =>
        prev.filter(
          (ep) =>
            !(
              ep.seasonNumber === seasonNumber &&
              ep.episodeNumber === episodeNumber
            )
        )
      );
    } else {
      // Add
      setWatchedEpisodes((prev) => [
        ...prev,
        {
          seasonNumber,
          episodeNumber,
          watchedAt: new Date(),
          count: 1,
        },
      ]);
    }

    setLoadingEpisodes((prev) => ({ ...prev, [episodeNumber]: true }));
    try {
      await toggleEpisodeWatchedApi({
        seriesId,
        seasonNumber,
        episodeNumber,
        force,
      });

      if (onProgressChange) {
        onProgressChange();
      }
    } catch (err) {
      console.error("Error toggling episode:", err);
      // Revert/Refetch
      getSeriesProgressApi(seriesId)
        .then((data: any) => setWatchedEpisodes(data.episodes || []))
        .catch(() => {});
    } finally {
      setLoadingEpisodes((prev) => ({ ...prev, [episodeNumber]: false }));
    }
  };

  const markEntireSeasonWatched = async () => {
    if (!user || !seriesId) return; // Removed episodes.length check (server filling support)
    reportManualUpdate();
    lastUpdateRef.current = Date.now();

    // Detect if this is a "Re-watch" (Incremental) action
    const isRewatch = isSeasonFullyWatched;
    const now = new Date();

    // Optimistic Update
    // If not loaded all, we only update what we have.
    // Backend will handle the rest (DB Filling).
    if (episodes.length > 0) {
      setWatchedEpisodes((prev) => {
        const next = [...prev];
        episodes.forEach((ep) => {
          const existingIndex = next.findIndex(
            (w) =>
              w.seasonNumber === seasonNumber &&
              w.episodeNumber === ep.episodeNumber
          );
          if (existingIndex > -1) {
            if (isRewatch) {
              // Increment
              next[existingIndex] = {
                ...next[existingIndex],
                count: (next[existingIndex].count || 1) + 1,
                watchedAt: now,
              };
            }
          } else {
            // Add
            next.push({
              seasonNumber,
              episodeNumber: ep.episodeNumber,
              watchedAt: now,
              count: 1,
            });
          }
        });
        return next;
      });
    }

    setIsProcessingSeason(true);
    try {
      // Use loaded episodes from component state instead of empty array
      // This avoids unnecessary backend API calls since we already have all episodes
      const episodesToMark = episodes.map(ep => ({
        episodeNumber: ep.episodeNumber
      }));
      
      await markSeasonWatchedApi({
        seriesId,
        seasonNumber,
        episodes: episodesToMark,
        increment: isRewatch,
      });

      if (onProgressChange) onProgressChange();
    } catch (err) {
      console.error("Error marking season:", err);
      getSeriesProgressApi(seriesId)
        .then((data: any) => setWatchedEpisodes(data.episodes || []))
        .catch(() => {});
    } finally {
      setIsProcessingSeason(false);
    }
  };

  const watchedCount = watchedEpisodes.filter(
    (ep) => ep.seasonNumber === seasonNumber
  ).length;

  // Use the API total count if available, otherwise fallback
  const totalCount =
    totalEpisodesCount > 0
      ? totalEpisodesCount
      : season.episodeCount || episodes.length || 0;

  const progress = totalCount > 0 ? (watchedCount / totalCount) * 100 : 0;
  const isSeasonFullyWatched = totalCount > 0 && watchedCount >= totalCount;

  const formatDate = (date: { year: number; month: number; day: number }) => {
    if (!date) return "Sin fecha";
    return `${date.day}/${date.month}/${date.year}`;
  };

  const formatRuntime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    return `${minutes} min`;
  };

  return (
    <div className="border rounded-lg overflow-hidden bg-card">
      <Button
        variant="ghost"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="h-auto min-h-14 w-full justify-between whitespace-normal p-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-bold">
            {seasonNumber === 0 ? "Especiales" : `Temporada ${seasonNumber}`}
          </span>
          <Badge variant="secondary" className="text-xs">
            {totalCount} episodios
          </Badge>
          {user && watchedCount > 0 && (
            <Badge variant="default" className="border-0 bg-watched text-background">
              {watchedCount}/{totalCount} vistos
            </Badge>
          )}
        </div>
        {isOpen ? (
          <ChevronUp className="w-5 h-5 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-5 h-5 text-muted-foreground" />
        )}
      </Button>

      {isOpen && (
        <div className="border-t bg-muted/20">
          {user && totalCount > 0 && (
            <div className="p-4 bg-muted/10 space-y-3">
              <div className="flex items-center gap-3">
                <Progress value={progress} className="flex-1" />
                <span className="text-xs text-muted-foreground font-medium">
                  {Math.round(progress)}%
                </span>
              </div>
              {!isSeasonFullyWatched && episodes.length > 0 && (
                  <Button
                    variant="outline"
                    className="h-10 w-full"
                    onClick={markEntireSeasonWatched}
                    disabled={isProcessingSeason}
                  >
                    {isProcessingSeason ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-2" />
                    ) : null}
                    Marcar toda la temporada como vista
                  </Button>
              )}
              {isSeasonFullyWatched && (
                <Button
                  variant="outline"
                  className="h-10 w-full"
                  onClick={markEntireSeasonWatched}
                  disabled={isProcessingSeason}
                >
                  {isProcessingSeason ? (
                    <Loader2 className="h-3 w-3 animate-spin mr-2" />
                  ) : null}
                  Ver toda la temporada de nuevo (+1)
                </Button>
              )}
            </div>
          )}

          {episodes.length === 0 && loading ? (
            <div className="p-8 text-center text-muted-foreground">
              Cargando episodios...
            </div>
          ) : episodes.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No hay episodios disponibles
            </div>
          ) : (
            <div className="divide-y max-h-[480px] overflow-y-auto scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent hover:scrollbar-thumb-muted-foreground/40">
              {episodes.map((episode) => {
                const watchedData = getWatchedEpisodeData(
                  episode.episodeNumber
                );
                const isWatched = !!watchedData;
                const count = watchedData?.count || (isWatched ? 1 : 0);

                return (
                  <div key={episode.id}>
                    <div className="flex gap-3 p-4 sm:gap-4">
                      {user && (
                        <div className="flex flex-col items-center gap-2 pt-1">
                          {loadingEpisodes[episode.episodeNumber] ? (
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          ) : (
                            <Checkbox
                              checked={isWatched}
                              onCheckedChange={() =>
                                toggleEpisodeWatched(episode.episodeNumber)
                              }
                              aria-label={`Visto: ${episode.title}`}
                              className="relative mt-1 size-5 after:absolute after:-inset-2.5"
                            />
                          )}
                          {isWatched && (
                            <div className="flex flex-col items-center">
                              <span className="text-xs text-muted-foreground">
                                x{count}
                              </span>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-10 w-10"
                                  aria-label={`Ver otra vez: ${episode.title}`}
                                  disabled={loadingEpisodes[episode.episodeNumber]}
                                  onClick={() =>
                                    toggleEpisodeWatched(
                                      episode.episodeNumber,
                                      true
                                    )
                                  }
                                  title="Ver otra vez (+1)"
                                >
                                  {loadingEpisodes[episode.episodeNumber] ? (
                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                  ) : (
                                    <Plus className="h-3 w-3" />
                                  )}
                                </Button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Episode image */}
                      {episode.primaryImage && (
                        <div className="h-14 w-20 shrink-0 sm:h-20 sm:w-32 rounded-md overflow-hidden bg-muted">
                          <img
                            src={episode.primaryImage.url}
                            alt={episode.title}
                            className="w-full h-full object-cover" loading="lazy" decoding="async" />
                        </div>
                      )}

                      {/* Episode info */}
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4
                              className={`font-semibold text-sm ${
                                isWatched ? "text-muted-foreground" : ""
                              }`}
                            >
                              {seasonNumber === 0 ? "★" : `${episode.episodeNumber}.`} {episode.title}
                            </h4>
                            <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                              {episode.plot}
                            </p>
                          </div>
                          {episode.rating &&
                            episode.rating.aggregateRating > 0 && (
                              <Badge
                                variant="secondary"
                                className="gap-1 shrink-0"
                              >
                                <Star className="w-3 h-3 fill-highlight text-highlight" />
                                {episode.rating.aggregateRating.toFixed(1)}
                              </Badge>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          {episode.releaseDate && (
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {formatDate(episode.releaseDate)}
                            </span>
                          )}
                          {episode.runtimeSeconds > 0 && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatRuntime(episode.runtimeSeconds)}
                            </span>
                          )}
                          {isWatched && (
                            <Badge
                              variant="default"
                              className="border-0 bg-watched text-background"
                            >
                              Visto {count > 1 ? `(${count})` : ""}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

            </div>
          )}
        </div>
      )}
    </div>
  );
}
