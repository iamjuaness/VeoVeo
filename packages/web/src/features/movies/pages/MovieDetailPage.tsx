import { useState, useEffect } from "react";
import { Button } from "../../../shared/components/ui/button";
import { Badge } from "../../../shared/components/ui/badge";
import { Eye, EyeOff, Plus, Check, Clock, Loader2, ListPlus, Send } from "lucide-react";
import type { MovieDetail } from "../../../interfaces/MovieDetail";
import type { Movie } from "../../../interfaces/Movie";
import { getMovieDetailById } from "../services/imdb";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/hooks/useAuth";
import { useMovies } from "../context/MoviesContext";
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
import { DetailHero, OriginSection, PeopleSection } from "../components/DetailLayout";

export default function MovieDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const goBack = useGoBack("/home");
  const [loadError, setLoadError] = useState<"notFound" | "network" | null>(null);
  const [reload, setReload] = useState(0);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  const {
    movies,
    moviesWatchedList,
    moviesWatchLaterList,
    searchResults,
    genreMovies,
    incrementWatchCount: incrementWatchCountContext,
    resetWatchCount: resetWatchCountContext,
    toggleWatchLater: toggleWatchLaterContext,
    processingMovies,
  } = useMovies();

  const movieFromContext =
    movies.find((m: Movie) => m.id === id) ||
    moviesWatchedList.find((m: Movie) => m.id === id) ||
    moviesWatchLaterList.find((m: Movie) => m.id === id) ||
    searchResults.find((m: Movie) => m.id === id) ||
    genreMovies.find((m: Movie) => m.id === id);

  const watchCount = movieFromContext?.watchCount ?? 0;
  const watchLater = movieFromContext?.watchLater ?? false;

  const [movie, setMovie] = useState<MovieDetail | null>(() => {
    if (!movieFromContext) return null;
    return {
      id: movieFromContext.id,
      type: movieFromContext.type || "movie",
      primaryTitle: movieFromContext.title,
      originalTitle: movieFromContext.title,
      primaryImage: {
        url: movieFromContext.poster || movieFromContext.backdrop || "",
        width: 0,
        height: 0,
      },
      startYear: movieFromContext.year,
      runtimeSeconds: movieFromContext.duration,
      genres: Array.isArray(movieFromContext.genres)
        ? movieFromContext.genres
        : [movieFromContext.genres],
      rating: {
        aggregateRating: movieFromContext.rating,
        voteCount: 0,
      },
      plot: movieFromContext.description,
      directors: [],
      writers: [],
      stars: [],
      originCountries: [],
      spokenLanguages: [],
      watchCount: movieFromContext.watchCount,
      watchLater: movieFromContext.watchLater,
    } as MovieDetail;
  });
  const [loading, setLoading] = useState(!movie);

  const [isRecommendModalOpen, setIsRecommendModalOpen] = useState(false);
  const [isAddToListModalOpen, setIsAddToListModalOpen] = useState(false);
  const { friends } = useSocial();

  useEffect(() => {
    async function fetchMovie() {
      if (!id) return;

      if (!movieFromContext) {
        setLoading(true);
      }

      setLoadError(null);
      try {
        const data = await getMovieDetailById(id);
        setMovie(data);
      } catch (err) {
        console.error(err);
        setLoadError(/^(400|404)/.test((err as Error).message) ? "notFound" : "network");
      } finally {
        setLoading(false);
      }
    }
    if (id) fetchMovie();
  }, [id, movieFromContext, reload]);

  useEffect(() => {
    if (movie?.primaryTitle) document.title = `${movie.primaryTitle} · CineMate`;
  }, [movie?.primaryTitle]);

  const incrementWatchCount = async (id: string) => {
    await incrementWatchCountContext(id);
    // Update local state for immediate feedback
    setMovie((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        watchCount: (prev.watchCount || 0) + 1,
        watchLater: false,
      };
    });
  };

  const resetWatchCount = async (id: string) => {
    await resetWatchCountContext(id);
    setMovie((prev) => {
      if (!prev) return null;
      return { ...prev, watchCount: 0 };
    });
  };

  const toggleWatchLater = async (id: string) => {
    await toggleWatchLaterContext(id);
    setMovie((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        watchLater: !prev.watchLater,
      };
    });
  };

  const formatRuntime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  };

  if (loading) {
    return <DetailSkeleton />;
  }

  if (!movie && loadError === "network") {
    return (
      <div className="min-h-screen bg-background pt-18">
        <AppHeader />
        <div className="flex flex-col items-center py-16">
          <RetryError
            message="No pudimos cargar la película. Revisa tu conexión."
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

  if (!movie) {
    return (
      <div className="min-h-screen bg-background pt-18">
        <AppHeader />
        <div className="px-4 py-16 text-center">
          <h1 className="mb-2 text-2xl font-bold">Película no encontrada</h1>
          <p className="mb-4 text-muted-foreground">Revisa el enlace o busca el título en el catálogo.</p>
          <Button asChild>
            <Link to="/home">Ir al catálogo</Link>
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

  const runAction = (action: (id: string) => Promise<void>) => {
    if (!user) return setShowLoginModal(true);
    // The context shows the error toast
    action(movie.id).catch(() => {});
  };

  const busy = processingMovies[movie.id];

  return (
    <div className="min-h-screen bg-background pb-28 pt-18 lg:pb-8">
      <AppHeader
        login={[showLoginModal, setShowLoginModal]}
        register={[showRegisterModal, setShowRegisterModal]}
      />

      <main>
        <DetailHero
          title={movie.primaryTitle}
          originalTitle={movie.originalTitle}
          poster={movie.primaryImage?.url}
          meta={[movie.startYear, movie.runtimeSeconds > 0 && formatRuntime(movie.runtimeSeconds)]}
          genres={movie.genres}
          rating={movie.rating?.aggregateRating}
          votes={movie.rating?.voteCount}
          plot={movie.plot}
          onBack={goBack}
          badges={
            <>
              {watchCount > 0 && (
                <Badge className="border-0 bg-watched text-background">
                  <Eye aria-hidden="true" />
                  Vista{watchCount > 1 ? ` ${watchCount}×` : ""}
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
          <Button onClick={() => runAction(incrementWatchCount)} disabled={busy} className="h-12 w-full px-8 text-base sm:w-auto">
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Eye aria-hidden="true" />}
            {watchCount > 0 ? "Vista otra vez (+1)" : "Marcar como vista"}
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => runAction(toggleWatchLater)}
              disabled={busy || watchCount > 0}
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
            <ShareButton title={movie.primaryTitle} />
            {watchCount > 0 && !watchLater && (
              <Button variant="ghost" onClick={() => runAction(resetWatchCount)} disabled={busy} className="text-destructive hover:text-destructive">
                <EyeOff aria-hidden="true" />
                Quitar de vistas
              </Button>
            )}
          </div>
          <WatchProviders imdbId={movie.id} type="movie" title={movie.primaryTitle} className="max-w-xl" />
        </DetailHero>

        <div className="container mx-auto flex flex-col gap-10 px-4 py-10">
          <PeopleSection title="Reparto principal" people={movie.stars?.slice(0, 6)} />
          <PeopleSection title="Dirección" people={movie.directors} />
          <PeopleSection title="Guion" people={movie.writers} />
          <OriginSection countries={movie.originCountries} languages={movie.spokenLanguages} />
          <FriendsOpinions mediaId={movie.id} />
          <ReviewSection mediaId={movie.id} mediaType="movie" onLogin={() => setShowLoginModal(true)} />
        </div>
      </main>

      <RecommendModal
        open={isRecommendModalOpen}
        onOpenChange={setIsRecommendModalOpen}
        mediaId={movie.id}
        mediaType="movie"
        mediaTitle={movie.primaryTitle}
        mediaPoster={movie.primaryImage?.url || ""}
      />

      <AddToListModal
        open={isAddToListModalOpen}
        onOpenChange={setIsAddToListModalOpen}
        mediaId={movie.id}
        mediaType="movie"
        mediaTitle={movie.primaryTitle}
        mediaPoster={movie.primaryImage?.url || ""}
      />
    </div>
  );
}
