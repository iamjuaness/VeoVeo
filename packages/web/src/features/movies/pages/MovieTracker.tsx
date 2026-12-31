import { normalizeRating, normalizeRatings, type RatingValue } from "../../../shared/lib/ratings";
import { readJSON } from "../../../shared/lib/storage";
import { useState, useEffect, useRef } from "react";
import { Stats } from "../../stats/components/Stats";
import { AppHeader } from "../../../shared/components/layout/AppHeader";
import { CatalogEmpty, CatalogFilters, CatalogSearch, GridSkeleton, StatusTabs, GRID_CLASS } from "../components/Catalog";
import { Slider } from "../components/Slider";
import { MovieCard } from "../components/MovieCard";
import { useNavigate } from "react-router-dom";
import type { Genre } from "../../../shared/lib/genres";
import { Button } from "../../../shared/components/ui/button";
import { useFilteredMovies } from "../hooks/useFilteredMovies";
import { useAuth } from "../../auth/hooks/useAuth";
import { useMovies } from "../context/MoviesContext";
import { Loader2, Search, Eye, EyeOff, Shuffle, X } from "lucide-react";
import { ImportPrompt } from "../../import/ImportPrompt";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../shared/components/ui/select";
import { VirtuosoGrid, type GridStateSnapshot } from "react-virtuoso";

// Grid measurements survive route changes so coming back from a detail page can restore the scroll
let gridSnapshot: GridStateSnapshot | null = null;
import { RetryError } from "../../../shared/components/common/RetryError";
import { useGenreMovies } from "../hooks/useGenreMovies";
import { SliderSkeleton } from "../components/SliderSkeleton";
import { Recommendations } from "../components/Recommendations";
import { WelcomeBanner } from "../components/WelcomeBanner";

export default function MovieTracker() {
  const {
    movies,
    setCurrentPage,
    totalResults,
    loading,
    hasMore,
    moviesWatchedList,
    moviesWatchLaterList,
    searchTerm,
    setSearchTerm,
    activeSearchTerm,
    clearSearch,
    statsLoading,
    performSearch,
    searchResults,
    searchLoading,
    filterStatus,
    setFilterStatus,
    incrementWatchCount,
    resetWatchCount,
    toggleWatchLater,
    processingMovies,
    searchError,
    activateFeed,
    feedError,
    retryFeed,
    lastScrollPosition,
    setLastScrollPosition,
  } = useMovies();
  useEffect(activateFeed, [activateFeed]);
  const [selectedGenres, setSelectedGenres] = useState<{
    all: Genre;
    watched: Genre;
    watchLater: Genre;
  }>(() => {
    return readJSON("moviesSelectedGenres", {
          all: "All",
          watched: "All",
          watchLater: "All",
        });
  });


  // Estado por pestaña (all / watched / watchLater)
  const [selectedRatings, setSelectedRatings] = useState<{
    all: RatingValue;
    watched: RatingValue;
    watchLater: RatingValue;
  }>(() => {
    return normalizeRatings(readJSON("moviesSelectedRatings", {
          all: "All",
          watched: "All",
          watchLater: "All",
        }));
  });

  const [watchedOrder, setWatchedOrder] = useState<"asc" | "desc">(
    () =>
      (localStorage.getItem("moviesWatchedOrder") as "asc" | "desc") || "desc",
  );

  useEffect(() => {
    localStorage.setItem("moviesWatchedOrder", watchedOrder);
  }, [watchedOrder]);

  const [hideWatched, setHideWatched] = useState(
    () => localStorage.getItem("moviesHideWatched") === "true",
  );

  useEffect(() => {
    localStorage.setItem("moviesHideWatched", String(hideWatched));
  }, [hideWatched]);

  const isMountedRef = useRef(false);

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [showScrollSearch, setShowScrollSearch] = useState(false);
  const [showFloatingSearch, setShowFloatingSearch] = useState(false);

  const handleRatingChange = (value: string) => {
    const parsed = normalizeRating(value);
    setSelectedRatings((prev) => ({
      ...prev,
      [filterStatus]: parsed,
    }));
  };

  const handleGenreChange = (genre: Genre) => {
    setSelectedGenres((prev) => ({
      ...prev,
      [filterStatus]: genre,
    }));

    if (genre === "All" && filterStatus === "all") {
      setCurrentPage(1);
    }
  };

  const { genreMovies, isLoadingGenre, errorGenre, loadMoreGenreMovies } =
    useGenreMovies(
      filterStatus === "all" ? selectedGenres[filterStatus] : "All",
    );

  // Use the new custom hook for filtered movies
  const displayedMovies = useFilteredMovies({
    movies,
    moviesWatchedList,
    moviesWatchLaterList,
    filterStatus,
    searchTerm: activeSearchTerm,
    selectedGenres,
    selectedRatings,
    watchedOrder,
    genreMovies,
    hideWatched: hideWatched && !!user,
  });

  const featuredMovies = movies
    .filter((movie) => movie.poster?.trim())
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 6);

  const moviesToDisplay =
    activeSearchTerm.trim() && filterStatus === "all"
      ? searchResults
      : displayedMovies;
  const filteredMoviesToDisplay = moviesToDisplay.filter(
    (movie) =>
      movie.title &&
      typeof movie.title === "string" &&
      movie.title.trim() !== "" &&
      movie.type &&
      (movie.type === "movie" ||
        movie.type === "video" ||
        movie.type === "tvMovie") &&
      (activeSearchTerm.trim() !== "" ||
        (movie.year &&
          movie.year !== 0 &&
          movie.poster &&
          typeof movie.poster === "string" &&
          movie.poster.trim() !== "" &&
          movie.rating &&
          movie.rating !== 0)),
  );

  useEffect(() => {
    if (isMountedRef.current) {
      setCurrentPage(1);
    } else {
      isMountedRef.current = true;
    }
  }, [
    filterStatus,
    watchedOrder,
    selectedGenres,
    selectedRatings,
    activeSearchTerm,
  ]);

  // Clear the search only when the tab changes, not on remount (coming back from a detail page)
  const prevFilterRef = useRef(filterStatus);
  useEffect(() => {
    if (prevFilterRef.current === filterStatus) return;
    prevFilterRef.current = filterStatus;
    clearSearch();
  }, [filterStatus]);

  useEffect(() => {
    localStorage.setItem(
      "moviesSelectedGenres",
      JSON.stringify(selectedGenres),
    );
  }, [selectedGenres]);

  useEffect(() => {
    localStorage.setItem(
      "moviesSelectedRatings",
      JSON.stringify(selectedRatings),
    );
  }, [selectedRatings]);

  useEffect(() => {
    const savedPage = localStorage.getItem("currentPage");
    if (savedPage) setCurrentPage(Number(savedPage));
  }, []);

  // Restore scroll position only once when movies are loaded
  const hasRestoredScroll = useRef(false);
  useEffect(() => {
    if (
      !hasRestoredScroll.current &&
      lastScrollPosition > 0 &&
      filteredMoviesToDisplay.length > 0
    ) {
      hasRestoredScroll.current = true;
      const timer = setTimeout(() => {
        window.scrollTo({
          top: lastScrollPosition,
          behavior: "instant" as any,
        });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [filteredMoviesToDisplay.length, lastScrollPosition]);

  useEffect(() => {
    let debounceTimer: ReturnType<typeof setTimeout>;
    // On unmount the next page is already rendered and window.scrollY is clamped, so keep the last real value
    let lastY = window.scrollY;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      lastY = currentScrollY;
      setShowScrollSearch(currentScrollY > 700);

      // Debounce saving scroll position
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        setLastScrollPosition(currentScrollY);
      }, 500);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      clearTimeout(debounceTimer);
      window.removeEventListener("scroll", handleScroll);
      if (lastY > 0) {
        setLastScrollPosition(lastY);
        localStorage.setItem("moviesLastScroll", lastY.toString());
      }
    };
  }, [setLastScrollPosition]);

  // Estadísticas
  const stats = {
    total: totalResults,
    watched: moviesWatchedList.length,
    watchLater: moviesWatchLaterList.length,
  };

  return (
    <div className="min-h-screen bg-background pt-18">
      <AppHeader
        login={[showLoginModal, setShowLoginModal]}
        register={[showRegisterModal, setShowRegisterModal]}
        actions={
          showScrollSearch && (
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10"
              onClick={() => setShowFloatingSearch((v) => !v)}
              aria-label="Buscar películas"
              aria-expanded={showFloatingSearch}
            >
              <Search aria-hidden="true" />
            </Button>
          )
        }
      />

      {showFloatingSearch && (
        <div className="fixed left-4 right-4 top-20 z-40 mx-auto flex max-w-2xl gap-2 rounded-xl border bg-popover p-2 shadow-lg">
          <CatalogSearch
            label="Buscar películas"
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            performSearch={performSearch}
          />
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11"
            onClick={() => setShowFloatingSearch(false)}
            aria-label="Cerrar búsqueda"
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      )}

      <main className="container mx-auto flex flex-col gap-6 px-4 pt-4 pb-8">
        <h1 className="sr-only">Películas</h1>
        {!user && !authLoading && (
          <WelcomeBanner onRegister={() => setShowRegisterModal(true)} />
        )}
        {loading && movies.length === 0 ? (
          <SliderSkeleton />
        ) : (
          featuredMovies.length > 0 && <Slider items={featuredMovies} basePath="/movie" />
        )}

        {user && (
          <Stats
            total={totalResults}
            watched={stats.watched}
            watchLater={stats.watchLater}
            loading={statsLoading}
          />
        )}
        {user && (
          <ImportPrompt empty={!statsLoading && !activeSearchTerm && moviesWatchedList.length === 0} />
        )}

        {user && !activeSearchTerm && (
          <Recommendations
            kind="movie"
            watched={moviesWatchedList}
            exclude={[...moviesWatchedList, ...moviesWatchLaterList].map((m) => m.id)}
          />
        )}

        <div className="flex flex-col gap-4">
          <CatalogSearch
            label="Buscar películas"
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            performSearch={performSearch}
          />
          {user && (
            <StatusTabs
              value={filterStatus}
              onChange={setFilterStatus}
              disabled={statsLoading}
              tabs={[
                { value: "all", label: "Todas", count: stats.total },
                { value: "watched", label: "Vistas", count: stats.watched },
                { value: "watchLater", label: "Pendientes", count: stats.watchLater },
              ]}
            />
          )}
        </div>

        <div>
          <CatalogFilters
            title={
              activeSearchTerm ? `Resultados para "${activeSearchTerm}"` :
              filterStatus === "all" ? "Explorar películas" :
              filterStatus === "watched" ? "Mi historial" :
              "Pendientes"
            }
            searching={!!activeSearchTerm}
            onClearSearch={clearSearch}
            genre={selectedGenres[filterStatus]}
            onGenreChange={handleGenreChange}
            rating={selectedRatings[filterStatus]}
            onRatingChange={handleRatingChange}
          >
            {filterStatus === "all" && user && (
              <Button
                variant={hideWatched ? "default" : "outline"}
                aria-pressed={hideWatched}
                onClick={() => setHideWatched((v) => !v)}
              >
                {hideWatched ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                Ocultar vistas
              </Button>
            )}
            {filterStatus === "watchLater" && filteredMoviesToDisplay.length > 1 && (
              <Button
                variant="outline"
                onClick={() => {
                  const pick = filteredMoviesToDisplay[Math.floor(Math.random() * filteredMoviesToDisplay.length)];
                  navigate(`/movie/${pick.id}`);
                }}
              >
                <Shuffle aria-hidden="true" />
                ¿Qué veo hoy?
              </Button>
            )}
            {filterStatus === "watched" && (
              <Select value={watchedOrder} onValueChange={(value) => setWatchedOrder(value as "asc" | "desc")}>
                <SelectTrigger aria-label="Orden" className="h-10 w-full min-w-0 sm:w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="desc">Más recientes</SelectItem>
                  <SelectItem value="asc">Más antiguas</SelectItem>
                </SelectContent>
              </Select>
            )}
          </CatalogFilters>

          {errorGenre && (
            <p role="alert" className="py-4 text-destructive">{errorGenre}</p>
          )}

          <div className="pt-3">
          {filteredMoviesToDisplay.length === 0 ? (
            loading || searchLoading || (filterStatus === "all" && isLoadingGenre) ? (
              <GridSkeleton />
            ) : feedError && filterStatus === "all" && !activeSearchTerm ? (
              <RetryError message="No pudimos cargar las películas." onRetry={retryFeed} />
            ) : (
              <CatalogEmpty
                noun="películas"
                status={filterStatus}
                searchTerm={activeSearchTerm}
                searchError={searchError}
                onClear={clearSearch}
              />
            )
          ) : (
            <div className="min-h-screen">
              <VirtuosoGrid
                useWindowScroll
                restoreStateFrom={gridSnapshot}
                stateChanged={(state) => (gridSnapshot = state)}
                data={filteredMoviesToDisplay}
                totalCount={filteredMoviesToDisplay.length}
                overscan={1200}
                increaseViewportBy={800}
                endReached={() => {
                  if (selectedGenres[filterStatus] !== "All") {
                  loadMoreGenreMovies();
                } else if (!loading && hasMore) {
                  setCurrentPage((prev) => prev + 1);
                }
                }}
                listClassName={GRID_CLASS}
                itemContent={(_index, movie) => (
                  <MovieCard key={movie.id}
                  movie={movie}
                  incrementWatchCount={incrementWatchCount}
                  resetWatchCount={resetWatchCount}
                  toggleWatchLater={toggleWatchLater}
                  user={user}
                  openLoginModal={() => setShowLoginModal(true)}
                  isProcessing={processingMovies[movie.id]}
                />
                )}
                components={{
                  Footer: () => (
                    <>
                      {feedError && filterStatus === "all" && !activeSearchTerm && (
                        <RetryError message="No pudimos cargar las películas." onRetry={retryFeed} />
                      )}
                      {loading && hasMore && !activeSearchTerm && (
                        <div className="flex justify-center py-6 text-muted-foreground" role="status" aria-label="Cargando">
                          <Loader2 className="h-5 w-5 animate-spin" />
                        </div>
                      )}
                    </>
                  ),
                }}
              />
            </div>
          )}
          </div>
        </div>
      </main>

      <footer className="border-t p-4 pb-28 text-center lg:pb-4">
        <p className="text-sm text-muted-foreground">
          &copy; {new Date().getFullYear()} CineMate. Todos los derechos reservados.
        </p>
      </footer>
    </div>
  );
}
