import { RATING_OPTIONS, normalizeRating, normalizeRatings, type RatingValue } from "../../../shared/lib/ratings";
import { readJSON } from "../../../shared/lib/storage";
import { useState, useEffect, useRef } from "react";
import { Stats } from "../../stats/components/Stats";
import { MovieSearchBar } from "../components/MovieSearchBar";
import { MovieFilters } from "../components/MovieFilters";
import { MovieCard } from "../components/MovieCard";
import { ModalLogin } from "../../auth/components/ModalLogin";
import { ModalRegister } from "../../auth/components/ModalRegister";
import { UserMenu } from "../../auth/components/UserMenu";
import { Theme } from "../../../shared/components/layout/Theme";
import { Hamburger } from "../../../shared/components/layout/Hamburguer";
import { Slider } from "../../../features/movies/components/Slider";
import { useNavigate } from "react-router-dom";
import { movieGenres, type Genre } from "../../../shared/lib/genres";
import { Button } from "../../../shared/components/ui/button";
import { useFilteredMovies } from "../hooks/useFilteredMovies";
import { useContext } from "react";
import { useAuth } from "../../auth/hooks/useAuth";
import { useMovies } from "../context/MoviesContext";
import { ThemeContext } from "../../../core/providers/ThemeContext";
import {
  Loader2,
  Search,
  Filter,
  Star,
  ArrowUpDown,
  Eye,
  EyeOff,
  LayoutGrid,
} from "lucide-react";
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
import { NotificationCenter } from "../../social/components/NotificationCenter";
import { useGenreMovies } from "../hooks/useGenreMovies";
import { SliderSkeleton } from "../components/SliderSkeleton";
import { Recommendations } from "../components/Recommendations";
import { MovieCardSkeleton } from "../components/MovieCardSkeleton";

export default function MovieTracker() {
  const {
    movies,
    setMovies,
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
  const { user, setUser, logout } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const { isDarkMode, toggleTheme } = useContext(ThemeContext);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);
  const navigate = useNavigate();

  useMovies();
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

  const featuredMovies = [...movies]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 6)
    .map((movie) => ({
      ...movie,
      backdrop: `${movie.backdrop}&text=${encodeURIComponent(
        movie.title,
      )}+Backdrop`,
    }));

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

  // Auto-play del slider
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % featuredMovies.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [featuredMovies]);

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

  const { lastScrollPosition, setLastScrollPosition } = useMovies();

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

  const handleLogout = () => {
    logout();
    setMovies(displayedMovies);
    setFilterStatus("all");
    setSearchTerm("");
    clearSearch();
  };

  // Funciones del slider
  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % featuredMovies.length);
  };

  const prevSlide = () => {
    setCurrentSlide(
      (prev) => (prev - 1 + featuredMovies.length) % featuredMovies.length,
    );
  };

  const goToSlide = (index: number) => {
    setCurrentSlide(index);
  };

  // Estadísticas
  const stats = {
    total: totalResults,
    watched: moviesWatchedList.length,
    watchLater: moviesWatchLaterList.length,
  };

  return (
    <div className="min-h-screen bg-background relative">
      {/* Navbar fijo */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b shadow-sm transition-all duration-300 supports-backdrop-filter:bg-background/60 navbar-safe">
        <div className="container mx-auto px-4 h-[72px] flex items-center justify-between">
          <div className="flex items-center justify-between w-full">
            {/* Logo/Nombre */}
            <div
              className="flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer group"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              <div className="w-9 h-9 relative group-hover:scale-110 transition-transform duration-300">
                <img
                  src="/pelicula-de-video.png"
                  alt="CineMate Logo"
                  className="object-contain w-full h-full drop-shadow-md"
                />
              </div>
              <h1 className="text-2xl font-bold tracking-tight bg-linear-to-r from-primary to-primary/70 bg-clip-text text-transparent hidden sm:block">
                CineMate
              </h1>
            </div>

            {/* Navigation Links */}
            <div className="hidden md:flex items-center gap-2 absolute left-1/2 -translate-x-1/2">
              <Button
                variant="default"
                size="sm"
                onClick={() => navigate("/home")}
                className="gap-2"
              >
                <LayoutGrid className="w-4 h-4" />
                Películas
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/series")}
                className="gap-2"
              >
                <LayoutGrid className="w-4 h-4" />
                Series
              </Button>
            </div>

            {/* Controles de navegación */}
            {!user ? (
              <>
                {/* Desktop (lg y superior): lupa + login + register */}
                <div className="hidden lg:flex items-center gap-2 fixed right-4 top-safe-nav z-50">
                  {showScrollSearch && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setShowFloatingSearch(!showFloatingSearch)}
                      className="bg-background/50 hover:bg-background/80 backdrop-blur-sm border rounded-full w-10 h-10"
                      aria-label="Buscar películas"
                    >
                      <Search className="w-5 h-5 text-muted-foreground" />
                    </Button>
                  )}
                  {/* Modal de Inicio de Sesión */}
                  <ModalLogin
                    open={showLoginModal}
                    setOpen={setShowLoginModal}
                    onLogin={setUser}
                    openRegisterModal={() => setShowRegisterModal(true)}
                  />
                  {/* Modal de Registro */}
                  <ModalRegister
                    open={showRegisterModal}
                    setOpen={setShowRegisterModal}
                  />
                </div>

                {/* Mobile: lupa + theme + hamburger */}
                <div className="fixed right-4 top-safe-nav z-50 flex items-center gap-2 lg:hidden">
                  {showScrollSearch && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setShowFloatingSearch(!showFloatingSearch)}
                      className="bg-background/50 hover:bg-background/80 backdrop-blur-sm border rounded-full w-10 h-10"
                      aria-label="Buscar películas"
                    >
                      <Search className="w-5 h-5 text-muted-foreground" />
                    </Button>
                  )}
                  <Theme toggleTheme={toggleTheme} />
                  <div className="h-6 w-px bg-border/50 mx-1" />
                  <Hamburger
                    showLoginModal={showLoginModal}
                    setShowLoginModal={setShowLoginModal}
                    showRegisterModal={showRegisterModal}
                    setShowRegisterModal={setShowRegisterModal}
                    showMobileMenu={showMobileMenu}
                    setShowMobileMenu={setShowMobileMenu}
                    setUser={setUser}
                    toggleTheme={toggleTheme}
                    isDarkMode={isDarkMode}
                    handleLogout={handleLogout}
                  />
                </div>
              </>
            ) : (
              /* Avatar de usuario y menú lateral */
              <div className="fixed right-4 top-safe-nav z-50 flex items-center gap-2">
                {showScrollSearch && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowFloatingSearch(!showFloatingSearch)}
                    className="bg-background/50 hover:bg-background/80 backdrop-blur-sm border rounded-full w-10 h-10"
                    aria-label="Buscar películas"
                  >
                    <Search className="w-5 h-5 text-muted-foreground" />
                  </Button>
                )}
                <NotificationCenter />
                <UserMenu open={showUserMenu} setOpen={setShowUserMenu} />
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Barra de búsqueda flotante */}
      {showFloatingSearch && (
        <div className="fixed top-20 left-4 right-4 z-40 max-w-2xl mx-auto animate-in slide-in-from-top-2 duration-300">
          <div className="flex items-center gap-2 [&_input]:bg-background [&_input]:shadow-lg">
            {/* Barra de búsqueda ocupando todo el espacio posible menos el botón cerrar */}
            <MovieSearchBar
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              performSearch={performSearch}
              className="grow"
            />

            {/* Botón cerrar sin posicionamiento absoluto */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowFloatingSearch(false)}
              aria-label="Cerrar búsqueda"
              className="shrink-0 bg-background border shadow-lg hover:bg-destructive/10 hover:text-destructive rounded-full h-11 w-11"
            >
              <span className="text-lg">✕</span>
            </Button>
          </div>
        </div>
      )}
      <div className="pt-18">
        {/* Header */}
        <header className="border-b bg-card">
          <div className="container mx-auto px-4 py-6">
            <div className="gap-6 mb-6">
              <div className="gap-2">
                {loading && movies.length === 0 ? (
                  <SliderSkeleton />
                ) : (
                  <Slider
                    featuredMovies={featuredMovies}
                    currentSlide={currentSlide}
                    prevSlide={prevSlide}
                    nextSlide={nextSlide}
                    goToSlide={goToSlide}
                    toggleWatchLater={() => {}}
                  />
                )}
              </div>

              {/* Estadísticas - Solo visible cuando el usuario está logueado */}
              {user && (
                <>
                  {/* Estadísticas */}
                  <Stats
                    total={totalResults}
                    watched={stats.watched}
                    watchLater={stats.watchLater}
                    loading={statsLoading}
                  />
                </>
              )}

              <div className="mb-3">
                {/* Barra de búsqueda */}
                <MovieSearchBar
                  searchTerm={searchTerm}
                  setSearchTerm={setSearchTerm}
                  performSearch={performSearch}
                />
              </div>

              {/* Filtros */}
              {user && (
                <MovieFilters
                  filterStatus={filterStatus}
                  setFilterStatus={setFilterStatus}
                  stats={stats}
                  disabled={statsLoading}
                />
              )}
            </div>
          </div>
        </header>

        {/* Grid de películas */}
        <main className="container mx-auto px-4 py-6 sm:py-8 pb-28 lg:pb-8">
          {user && !activeSearchTerm && (
            <Recommendations
              kind="movie"
              watched={moviesWatchedList}
              exclude={[...moviesWatchedList, ...moviesWatchLaterList].map((m) => m.id)}
            />
          )}
          {/* Selector de género y filtros mejorados */}
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6 lg:mb-8 lg:sticky lg:top-[72px] z-30 bg-background/80 backdrop-blur-md p-4 rounded-xl border shadow-sm transition-all duration-300">
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-bold tracking-tight">
                {activeSearchTerm
                  ? `Resultados para "${activeSearchTerm}"`
                  : filterStatus === "all"
                    ? "Explorar Catálogo"
                    : filterStatus === "watched"
                      ? "Mi Historial"
                      : "Lista de Pendientes"}
              </h2>
              {activeSearchTerm && (
                <Button
                  variant="ghost"
                  onClick={clearSearch}
                  size="sm"
                  className="ml-2 h-8 text-muted-foreground hover:text-foreground"
                >
                  Limpiar Búsqueda
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3 w-full lg:w-auto">
              {/* Género */}
              <div className="flex items-center gap-2 bg-muted/50 p-1 rounded-lg border border-border/50 hover:bg-muted/80 transition-colors min-w-0 sm:min-w-[160px]">
                <Filter className="w-4 h-4 text-muted-foreground ml-2 shrink-0" />
                <Select
                  value={selectedGenres[filterStatus]}
                  onValueChange={handleGenreChange}
                >
                  <SelectTrigger className="w-full min-w-0 border-0 bg-transparent focus:ring-0 h-8 text-sm font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {movieGenres.map((genre) => (
                      <SelectItem key={genre} value={genre}>
                        {genre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Rating */}
              <div className="flex items-center gap-2 bg-muted/50 p-1 rounded-lg border border-border/50 hover:bg-muted/80 transition-colors min-w-0 sm:min-w-[140px]">
                <Star className="w-4 h-4 text-yellow-500 ml-2 shrink-0" />
                <Select
                  value={String(selectedRatings[filterStatus])}
                  onValueChange={handleRatingChange}
                >
                  <SelectTrigger className="w-full min-w-0 border-0 bg-transparent focus:ring-0 h-8 text-sm font-medium whitespace-nowrap">
                    <SelectValue placeholder="All" />
                  </SelectTrigger>
                  <SelectContent>
                    {RATING_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {filterStatus === "all" && user && (
                <button
                  type="button"
                  aria-pressed={hideWatched}
                  onClick={() => setHideWatched((v) => !v)}
                  className={`flex items-center justify-center gap-2 px-3 h-10 rounded-lg border text-sm font-medium whitespace-nowrap transition-colors ${hideWatched ? "bg-primary text-primary-foreground border-primary" : "bg-muted/50 border-border/50 hover:bg-muted/80"}`}
                >
                  {hideWatched ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  Ocultar vistas
                </button>
              )}

              {filterStatus === "watched" && (
                <div className="flex items-center gap-2 bg-muted/50 p-1 rounded-lg border border-border/50 hover:bg-muted/80 transition-colors min-w-0 sm:min-w-[160px] col-span-2 sm:col-span-1">
                  <ArrowUpDown className="w-4 h-4 text-primary ml-2 shrink-0" />
                  <Select
                    value={watchedOrder}
                    onValueChange={(value) =>
                      setWatchedOrder(value as "asc" | "desc")
                    }
                  >
                    <SelectTrigger className="w-full min-w-0 border-0 bg-transparent focus:ring-0 h-8 text-sm font-medium whitespace-nowrap">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="desc">Más Recientes</SelectItem>
                      <SelectItem value="asc">Más Antiguas</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>
          {isLoadingGenre &&
            selectedGenres[filterStatus] !== "All" &&
            genreMovies.length === 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 justify-items-center py-8">
                {Array.from({ length: 10 }).map((_, i) => (
                  <MovieCardSkeleton key={i} />
                ))}
              </div>
            )}

          {/* 🔥 Mostrar error si hay */}
          {errorGenre && (
            <div className="text-center py-8 text-destructive">
              <p>{errorGenre}</p>
            </div>
          )}
          {filteredMoviesToDisplay.length === 0 ? (
            loading || searchLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 justify-items-center py-8">
                {Array.from({ length: 10 }).map((_, i) => (
                  <MovieCardSkeleton key={i} />
                ))}
              </div>
            ) : searchError ? (
              <div className="text-center py-12 px-4 max-w-md mx-auto">
                <div className="text-destructive mb-4 text-4xl">⚠️</div>
                <h3 className="text-xl font-semibold mb-2 text-destructive">
                  Error en la búsqueda
                </h3>
                <p className="text-muted-foreground mb-6">{searchError}</p>
                <Button variant="outline" onClick={clearSearch}>
                  Limpiar y reintentar
                </Button>
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-xl font-semibold mb-2">
                  No se encontraron películas
                </h3>
                <p className="text-muted-foreground">
                  {activeSearchTerm
                    ? `No hay resultados para "${activeSearchTerm}"`
                    : "No hay películas en esta categoría"}
                </p>
                {activeSearchTerm && (
                  <Button
                    variant="outline"
                    onClick={clearSearch}
                    className="mt-4"
                  >
                    Ver todas las películas
                  </Button>
                )}
              </div>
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
                    // Si hay género seleccionado, usar loadMoreGenreMovies
                    loadMoreGenreMovies();
                  } else {
                    // Si no hay género, usar paginación normal
                    if (!loading && hasMore) {
                      setCurrentPage((prev) => prev + 1);
                    }
                  }
                }}
                listClassName="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 justify-items-center py-8"
                itemContent={(_index, movie) => (
                  <div
                    key={movie.id}
                    className="cursor-pointer h-full w-full flex justify-center"
                    tabIndex={0}
                    onClick={() => navigate(`/movie/${movie.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ")
                        navigate(`/movie/${movie.id}`);
                    }}
                    role="button"
                    aria-label={`Ver detalles de ${movie.title}`}
                  >
                    <MovieCard
                      movie={movie}
                      incrementWatchCount={incrementWatchCount}
                      resetWatchCount={resetWatchCount}
                      toggleWatchLater={toggleWatchLater}
                      user={user}
                      openLoginModal={() => setShowLoginModal(true)}
                      isProcessing={processingMovies[movie.id]}
                    />
                  </div>
                )}
                components={{
                  Footer: () => (
                    <>
                      {loading && hasMore && !activeSearchTerm && (
                        <div className="flex justify-center py-6 text-gray-400">
                          <span className="animate-pulse text-lg">
                            <Loader2 className="w-5 h-5 animate-spin" />
                          </span>
                        </div>
                      )}
                    </>
                  ),
                }}
              />
            </div>
          )}
        </main>

        <footer className="border-t border-gray-200 p-4 text-center">
          <p className="text-sm text-gray-500">
            &copy; {new Date().getFullYear()} CineMate. Todos los derechos
            reservados.
          </p>
        </footer>
      </div>
    </div>
  );
}
