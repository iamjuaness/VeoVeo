import { normalizeRating, normalizeRatings, type RatingValue } from "../../../shared/lib/ratings";
import { readJSON } from "../../../shared/lib/storage";
import { useState, useMemo, useEffect, useRef } from "react";
import { Stats } from "../../stats/components/Stats";
import { AppHeader } from "../../../shared/components/layout/AppHeader";
import { CatalogEmpty, CatalogFilters, CatalogSearch, GridSkeleton, StatusTabs, GRID_CLASS } from "../../movies/components/Catalog";
import { Slider } from "../../movies/components/Slider";
import { SeriesCard } from "../components/SeriesCard";
import { Button } from "../../../shared/components/ui/button";
import { useFilteredSeries } from "../hooks/useFilteredSeries";
import { useGenreSeries } from "../hooks/useGenreSeries";
import type { Genre } from "../../../shared/lib/genres";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../shared/components/ui/select";
import { Loader2, Search, Eye, EyeOff, X } from "lucide-react";
import { VirtuosoGrid, type GridStateSnapshot } from "react-virtuoso";

// Grid measurements survive route changes so coming back from a detail page can restore the scroll
let gridSnapshot: GridStateSnapshot | null = null;
import { RetryError } from "../../../shared/components/common/RetryError";
import { useAuth } from "../../auth/hooks/useAuth";
import { useSeries } from "../context/SeriesContext";
import { SliderSkeleton } from "../../movies/components/SliderSkeleton";
import { Recommendations } from "../../movies/components/Recommendations";


export default function SeriesTracker() {
  const {
    series,
    setCurrentPage,
    totalResults,
    loading,
    hasMore,
    seriesWatchLaterList,
    seriesWatchedList,
    seriesInProgressList,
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
    lastScrollPosition,
    setLastScrollPosition,
    markAsWatched,
    resetWatched,
    toggleWatchLater,
    searchError,
    processingSeries,
    activateFeed,
    feedError,
    retryFeed,
  } = useSeries();
  useEffect(activateFeed, [activateFeed]);

  const [selectedGenres, setSelectedGenres] = useState<{
    all: Genre;
    watched: Genre;
    watchLater: Genre;
    inProgress: Genre;
  }>(() => {
    return readJSON("seriesSelectedGenres", {
          all: "All",
          watched: "All",
          watchLater: "All",
          inProgress: "All",
        });
  });


  const [selectedRatings, setSelectedRatings] = useState<{
    all: RatingValue;
    watched: RatingValue;
    watchLater: RatingValue;
    inProgress: RatingValue;
  }>(() => {
    return normalizeRatings(readJSON("seriesSelectedRatings", {
          all: "All",
          watched: "All",
          watchLater: "All",
          inProgress: "All",
        }));
  });

  const [watchedOrder, setWatchedOrder] = useState<"asc" | "desc">(
    () => (localStorage.getItem("seriesWatchedOrder") as "asc" | "desc") || "desc"
  );

  useEffect(() => {
    localStorage.setItem("seriesWatchedOrder", watchedOrder);
  }, [watchedOrder]);

  const [hideWatched, setHideWatched] = useState(
    () => localStorage.getItem("seriesHideWatched") === "true",
  );

  useEffect(() => {
    localStorage.setItem("seriesHideWatched", String(hideWatched));
  }, [hideWatched]);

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

  const { genreSeries, isLoadingGenre, errorGenre, loadMoreGenreSeries } =
    useGenreSeries(filterStatus === "all" ? selectedGenres[filterStatus] : "All");

  useEffect(() => {
    localStorage.setItem(
      "seriesSelectedGenres",
      JSON.stringify(selectedGenres)
    );
  }, [selectedGenres]);

  useEffect(() => {
    localStorage.setItem(
      "seriesSelectedRatings",
      JSON.stringify(selectedRatings)
    );
  }, [selectedRatings]);

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const { user } = useAuth();
  const [showScrollSearch, setShowScrollSearch] = useState(false);
  const [showFloatingSearch, setShowFloatingSearch] = useState(false);
  // Prevent Page Reset on Mount (Preserve Context State)
  const isMountedRef = useRef(false);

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
        localStorage.setItem("seriesLastScroll", lastY.toString());
      }
    };
  }, [setLastScrollPosition]);



  // Featured series for slider (top rated)
  const featuredSeries = useMemo(() => {
    return [...series]
      .filter((s) => s.rating >= 7.5 && s.poster && s.poster.trim() !== "")
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 5);
  }, [series]);

  const displayedSeries = useFilteredSeries({
    series,
    seriesWatchedList,
    seriesWatchLaterList,
    seriesInProgressList,
    filterStatus,
    searchTerm: activeSearchTerm,
    selectedGenres,
    selectedRatings,
    watchedOrder,
    genreSeries,
    hideWatched: hideWatched && !!user,
  });

  const seriesToDisplay =
    activeSearchTerm.trim() && filterStatus === "all"
      ? searchResults
      : displayedSeries;
  const filteredSeriesToDisplay = seriesToDisplay.filter(
    (s) =>
      s.title &&
      typeof s.title === "string" &&
      s.title.trim() !== "" &&
      s.type &&
      (s.type === "tvSeries" || s.type === "tvMiniSeries") &&
      (activeSearchTerm.trim() !== "" ||
        (s.year &&
          s.year !== 0 &&
          s.poster &&
          typeof s.poster === "string" &&
          s.poster.trim() !== "" &&
          s.rating &&
          s.rating !== 0))
  );

  // Restore scroll position only once when series are loaded
  const hasRestoredScroll = useRef(false);
  useEffect(() => {
    if (
      !hasRestoredScroll.current &&
      lastScrollPosition > 0 &&
      filteredSeriesToDisplay.length > 0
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
  }, [filteredSeriesToDisplay.length, lastScrollPosition]);

  useEffect(() => {
    if (isMountedRef.current) {
      setCurrentPage(1);
    } else {
      isMountedRef.current = true;
    }
  }, [filterStatus, activeSearchTerm, selectedGenres, selectedRatings, watchedOrder]);

  // Clear the search only when the tab changes, not on remount (coming back from a detail page)
  const prevFilterRef = useRef(filterStatus);
  useEffect(() => {
    if (prevFilterRef.current === filterStatus) return;
    prevFilterRef.current = filterStatus;
    clearSearch();
  }, [filterStatus]);

  const stats = {
    total: totalResults,
    watched: seriesWatchedList.length,
    watchLater: seriesWatchLaterList.length,
    inProgress: seriesInProgressList.length,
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
              aria-label="Buscar series"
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
            label="Buscar series"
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

      <main className="container mx-auto flex flex-col gap-6 px-4 pt-4 pb-28 lg:pb-8">
        <h1 className="sr-only">Series</h1>
        {loading && series.length === 0 ? (
          <SliderSkeleton />
        ) : (
          featuredSeries.length > 0 && !activeSearchTerm && filterStatus === "all" && <Slider items={featuredSeries} basePath="/series" />
        )}

        {user && (
          <Stats
            total={totalResults}
            watched={stats.watched}
            watchLater={stats.watchLater}
            loading={statsLoading}
          />
        )}

        {user && !activeSearchTerm && (
          <Recommendations
            kind="series"
            watched={[...seriesWatchedList, ...seriesInProgressList]}
            exclude={[...seriesWatchedList, ...seriesInProgressList, ...seriesWatchLaterList].map((s) => s.id)}
          />
        )}

        <div className="flex flex-col gap-4">
          <CatalogSearch
            label="Buscar series"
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
                { value: "inProgress", label: "En progreso", count: stats.inProgress },
                { value: "watchLater", label: "Pendientes", count: stats.watchLater },
              ]}
            />
          )}
        </div>

        <div>
          <CatalogFilters
            title={
              activeSearchTerm ? `Resultados para "${activeSearchTerm}"` :
              filterStatus === "all" ? "Explorar series" :
              filterStatus === "watched" ? "Mi historial" :
                filterStatus === "inProgress" ? "En progreso" :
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
          {filteredSeriesToDisplay.length === 0 ? (
            loading || searchLoading || (filterStatus === "all" && isLoadingGenre) ? (
              <GridSkeleton />
            ) : feedError && filterStatus === "all" && !activeSearchTerm ? (
              <RetryError message="No pudimos cargar las series." onRetry={retryFeed} />
            ) : (
              <CatalogEmpty
                noun="series"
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
                data={filteredSeriesToDisplay}
                totalCount={filteredSeriesToDisplay.length}
                overscan={1200}
                increaseViewportBy={800}
                endReached={() => {
                  if (selectedGenres[filterStatus] !== "All") {
                  loadMoreGenreSeries();
                } else if (!loading && hasMore) {
                  setCurrentPage((prev) => prev + 1);
                }
                }}
                listClassName={GRID_CLASS}
                itemContent={(_index, s) => (
                  <SeriesCard key={s.id}
                  series={s}
                  toggleWatchLater={toggleWatchLater}
                  markAsWatched={markAsWatched}
                  resetWatched={resetWatched}
                  watched={seriesWatchedList.some((ws) => ws.id === s.id)}
                  inProgress={seriesInProgressList.some((ip) => ip.id === s.id)}
                  user={user}
                  openLoginModal={() => setShowLoginModal(true)}
                  isProcessing={processingSeries[s.id]}
                />
                )}
                components={{
                  Footer: () => (
                    <>
                      {feedError && filterStatus === "all" && !activeSearchTerm && (
                        <RetryError message="No pudimos cargar las series." onRetry={retryFeed} />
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
    </div>
  );
}
