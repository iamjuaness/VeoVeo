import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Button } from "../../../shared/components/ui/button";
import { Badge } from "../../../shared/components/ui/badge";
import { Plus, Check, Tv, Eye, EyeOff, Loader2, Clock, ListPlus, Send } from "lucide-react";
import type { SeriesDetail } from "../../../interfaces/SeriesDetail";
import type { Series } from "../../../interfaces/Series";
import { getSeriesDetailById } from "../services/imdb";
import { getSeriesProgressApi } from "../services/series";
import { useAuth } from "../../auth/hooks/useAuth";
import { useSeries } from "../context/SeriesContext";
import { SeasonAccordion } from "../components/SeasonAccordion";
import { seasonToNumber } from "../utils/specials";
import { AppHeader } from "../../../shared/components/layout/AppHeader";
import { ShareButton } from "../../../shared/components/common/ShareButton";
import { RecommendModal } from "../../social/components/RecommendModal";
import { useSocial } from "../../social/context/SocialContext";
import { DetailSkeleton } from "../../../shared/components/ui/DetailSkeleton";
import { ReviewSection } from "../../social/components/reviews/ReviewSection";
import { FriendsOpinions } from "../../social/components/FriendActivity";
import { AddToListModal } from "../../social/components/lists/AddToListModal";
import { toast } from "sonner";
import { useGoBack } from "../../../shared/lib/useGoBack";
import { WatchProviders } from "../../watch/WatchProviders";
import { RetryError } from "../../../shared/components/common/RetryError";
import { DetailHero, OriginSection, PeopleSection } from "../../movies/components/DetailLayout";

interface WatchedEpisode {
  seasonNumber: number;
  episodeNumber: number;
  watchedAt: Date;
  _id?: string;
}

export default function SeriesDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const goBack = useGoBack("/series");
  const [loadError, setLoadError] = useState<"notFound" | "network" | null>(null);
  const [reload, setReload] = useState(0);
  const { user } = useAuth();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  const {
    seriesWatchLaterList,
    seriesWatchedList,
    seriesInProgressList,
    markAsWatched: markAsWatchedContext,
    resetWatched: resetWatchedContext,
    toggleWatchLater: toggleWatchLaterContext,
  } = useSeries();

  const [series, setSeries] = useState<SeriesDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [isRecommendModalOpen, setIsRecommendModalOpen] = useState(false);

  useEffect(() => {
    if (series?.primaryTitle) document.title = `${series.primaryTitle} · CineMate`;
  }, [series?.primaryTitle]);
  const [isAddToListModalOpen, setIsAddToListModalOpen] = useState(false);
  const { friends } = useSocial();

  const [watchedEpisodes, setWatchedEpisodes] = useState<WatchedEpisode[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const isWatched = seriesWatchedList.some((s: Series) => s.id === id);
  const watchLater = seriesWatchLaterList.some((s: Series) => s.id === id);

  useEffect(() => {
    if (!id) return;

    const fetchData = async () => {
      setLoading(true);
      setLoadError(null);
      setWatchedEpisodes([]);
      try {
        const details = await getSeriesDetailById(id);
        setSeries(details);

        if (user) {
          try {
            const progress = await getSeriesProgressApi(id);
            if (progress && progress.episodes) {
              setWatchedEpisodes(progress.episodes);
            }
          } catch (err) {
            console.warn("No se pudo obtener el progreso de la serie:", err);
          }
        }
      } catch (err) {
        console.error("Error fetching series data:", err);
        setLoadError(/^(400|404)/.test((err as Error).message) ? "notFound" : "network");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id, user, reload]);

  // Listen for socket updates to refresh progress locally without full reload
  useEffect(() => {
    const isInWatched = seriesWatchedList.some((s: Series) => s.id === id);
    const isInProgress = seriesInProgressList.some((s: Series) => s.id === id);
    if (isInWatched || isInProgress) {
      getSeriesProgressApi(id!)
        .then((p) => {
          if (p && p.episodes) setWatchedEpisodes(p.episodes);
        })
        .catch((err) => console.warn("No se pudo actualizar el progreso:", err));
    }
  }, [seriesWatchedList, seriesInProgressList, id]);

  const toggleWatchLater = async () => {
    if (!user) return setShowLoginModal(true);
    if (!id) return;
    setIsProcessing(true);
    try {
      await toggleWatchLaterContext(id);
    } catch {
      // The context shows the error toast
    } finally {
      setIsProcessing(false);
    }
  };

  const markAsWatched = async () => {
    if (!user) return setShowLoginModal(true);
    if (!id) return;
    const previousEpisodes = watchedEpisodes;
    const canRewatch = isWatched && watchedEpisodes.length > 0;

    if (isWatched && !canRewatch) {
      try {
        await resetWatchedContext(id);
        setWatchedEpisodes([]);
      } catch {
        // The context shows the error toast
      }
      return;
    }

    /* OPTIMISTIC UPDATE: Generate fake watched episodes for all seasons */
    if (series && series.seasons) {
      const allEpisodes: WatchedEpisode[] = [];
      series.seasons.forEach((season) => {
        const sn = seasonToNumber(season.season);
        if (sn === 0) return; // "marcar todo" no incluye especiales (igual que el servidor)
        for (let i = 1; i <= (season.episodeCount || 0); i++) {
          allEpisodes.push({
            seasonNumber: sn,
            episodeNumber: i,
            watchedAt: new Date(),
          });
        }
      });
      setWatchedEpisodes(allEpisodes);
    }

    setIsProcessing(true);
    try {
      await markAsWatchedContext(id);
      handleProgressChange();
    } catch {
      setWatchedEpisodes(previousEpisodes);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProgressChange = async () => {
    // Re-fetch progress to update the main progress bar or status
    if (id) {
      const p = await getSeriesProgressApi(id);
      if (p && p.episodes) setWatchedEpisodes(p.episodes);
    }
  };

  if (loading) {
    return <DetailSkeleton />;
  }

  if (!series && loadError === "network") {
    return (
      <div className="min-h-screen bg-background pt-18">
        <AppHeader />
        <div className="flex flex-col items-center py-16">
          <RetryError
            message="No pudimos cargar la serie. Revisa tu conexión."
            onRetry={() => {
              setLoading(true);
              setReload((n) => n + 1);
            }}
          />
          <Button variant="ghost" onClick={goBack}>
            Volver
          </Button>
        </div>
      </div>
    );
  }

  if (!series) {
    return (
      <div className="min-h-screen bg-background pt-18">
        <AppHeader />
        <div className="px-4 py-16 text-center">
          <h1 className="mb-2 text-2xl font-bold">Serie no encontrada</h1>
          <p className="mb-4 text-muted-foreground">Revisa el enlace o busca el título en el catálogo.</p>
          <Button asChild>
            <Link to="/series">Ir a Series</Link>
          </Button>
        </div>
      </div>
    );
  }

  const handleRecommend = () => {
    if (friends.length > 0) setIsRecommendModalOpen(true);
    else
      toast.info("Agrega amigos primero", {
        action: { label: "Ir a Social", onClick: () => navigate("/social") },
      });
  };

  const inProgress = !isWatched && seriesInProgressList.some((s) => s.id === id);
  const seasons = [...(series.seasons ?? [])].sort((a, b) => {
    // especiales (season 0 / "unknown") al final
    const na = seasonToNumber(a.season) || Infinity;
    const nb = seasonToNumber(b.season) || Infinity;
    return na === nb ? 0 : na - nb;
  });

  const removeWatched = async () => {
    if (!id) return;
    setIsProcessing(true);
    try {
      await resetWatchedContext(id);
      setWatchedEpisodes([]);
      handleProgressChange();
    } catch {
      // The context shows the error toast
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-28 pt-18 lg:pb-8">
      <AppHeader
        login={[showLoginModal, setShowLoginModal]}
        register={[showRegisterModal, setShowRegisterModal]}
      />

      <main>
        <DetailHero
          title={series.primaryTitle}
          originalTitle={series.originalTitle}
          poster={series.primaryImage?.url}
          meta={[
            series.startYear && `${series.startYear}${series.endYear ? `–${series.endYear}` : ""}`,
            seasons.length > 0 && `${seasons.length} ${seasons.length === 1 ? "temporada" : "temporadas"}`,
          ]}
          genres={series.genres}
          rating={series.rating?.aggregateRating}
          votes={series.rating?.voteCount}
          plot={series.plot}
          onBack={goBack}
          badges={
            <>
              {isWatched && (
                <Badge className="border-0 bg-watched text-background">
                  <Eye aria-hidden="true" />
                  Vista
                </Badge>
              )}
              {inProgress && (
                <Badge variant="secondary">
                  <Tv aria-hidden="true" />
                  En progreso
                </Badge>
              )}
              {watchLater && (
                <Badge className="border-0 bg-watchlist text-background">
                  <Clock aria-hidden="true" />
                  Pendiente
                </Badge>
              )}
            </>
          }
        >
          <Button onClick={markAsWatched} disabled={isProcessing} className="h-12 w-full px-8 text-base sm:w-auto">
            {isProcessing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Eye aria-hidden="true" />}
            {isWatched && watchedEpisodes.length > 0
              ? "Ver serie de nuevo (+1)"
              : isWatched
                ? "Quitar de vistas"
                : "Marcar toda la serie como vista"}
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={toggleWatchLater}
              disabled={isWatched || inProgress || isProcessing}
              aria-pressed={watchLater}
              className={watchLater ? "border-watchlist text-watchlist" : ""}
            >
              {watchLater ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
              {watchLater ? "En pendientes" : "Ver después"}
            </Button>
            {user && (
              <Button variant="outline" onClick={handleRecommend}>
                <Send aria-hidden="true" />
                Recomendar
              </Button>
            )}
            {user && (
              <Button variant="outline" onClick={() => setIsAddToListModalOpen(true)}>
                <ListPlus aria-hidden="true" />
                Añadir a lista
              </Button>
            )}
            <ShareButton title={series.primaryTitle} />
            {isWatched && watchedEpisodes.length > 0 && (
              <Button variant="ghost" onClick={removeWatched} disabled={!user || isProcessing} className="text-destructive hover:text-destructive">
                <EyeOff aria-hidden="true" />
                Quitar una vista (-1)
              </Button>
            )}
          </div>
          <WatchProviders imdbId={series.id} type="tv" title={series.primaryTitle} className="max-w-xl" />
        </DetailHero>

        <div className="container mx-auto flex flex-col gap-10 px-4 py-10">
          {seasons.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-bold">Temporadas</h2>
              {seasons.map((season) => (
                <SeasonAccordion
                  key={`${series.id}-${season.season}`}
                  seriesId={series.id}
                  season={season}
                  seasonNumber={seasonToNumber(season.season)}
                  onProgressChange={handleProgressChange}
                  initialWatchedEpisodes={watchedEpisodes}
                />
              ))}
            </section>
          )}
          <PeopleSection title="Reparto principal" people={series.stars?.slice(0, 6)} />
          <OriginSection countries={series.originCountries} languages={series.spokenLanguages} />
          <FriendsOpinions mediaId={series.id} />
          <ReviewSection mediaId={series.id} mediaType="series" onLogin={() => setShowLoginModal(true)} />
        </div>
      </main>

      <RecommendModal
        open={isRecommendModalOpen}
        onOpenChange={setIsRecommendModalOpen}
        mediaId={series.id}
        mediaType="series"
        mediaTitle={series.primaryTitle}
        mediaPoster={series.primaryImage?.url || ""}
      />

      <AddToListModal
        open={isAddToListModalOpen}
        onOpenChange={setIsAddToListModalOpen}
        mediaId={series.id}
        mediaType="series"
        mediaTitle={series.primaryTitle}
        mediaPoster={series.primaryImage?.url || ""}
      />
    </div>
  );
}
