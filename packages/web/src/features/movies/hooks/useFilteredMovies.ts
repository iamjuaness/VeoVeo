import { useMemo } from "react";
import type { Movie } from "../../../interfaces/Movie";
import type { Genre } from "../../../shared/lib/genres";
import { inRatingRange, type RatingValue } from "../../../shared/lib/ratings";

interface UseFilteredMoviesProps {
  movies: Movie[];
  moviesWatchedList: Movie[];
  moviesWatchLaterList: Movie[];
  filterStatus: "all" | "watched" | "watchLater";
  searchTerm: string;
  selectedGenres: {
    all: Genre;
    watched: Genre;
    watchLater: Genre;
  };
  selectedRatings: {
    all: RatingValue;
    watched: RatingValue;
    watchLater: RatingValue;
  };
  hideWatched?: boolean;
  watchedOrder: "asc" | "desc";
  genreMovies?: Movie[]; // 🔥 Películas del endpoint de género
}

export function useFilteredMovies({
  movies,
  moviesWatchedList,
  moviesWatchLaterList,
  filterStatus,
  searchTerm,
  selectedGenres,
  selectedRatings,
  watchedOrder,
  genreMovies,
  hideWatched = false,
}: UseFilteredMoviesProps) {
  return useMemo(() => {
    let base: Movie[] = [];
    const currentGenre = selectedGenres[filterStatus];

    if (filterStatus === "watched") {
      base = [...moviesWatchedList].sort((a, b) => {
        const aArr = Array.isArray(a.watchedAt) ? a.watchedAt : [];
        const bArr = Array.isArray(b.watchedAt) ? b.watchedAt : [];
        const aLast = aArr[aArr.length - 1];
        const bLast = bArr[bArr.length - 1];
        const aDate = aLast ? new Date(aLast).getTime() : 0;
        const bDate = bLast ? new Date(bLast).getTime() : 0;
        return watchedOrder === "asc" ? aDate - bDate : bDate - aDate;
      });
    } else if (filterStatus === "watchLater") {
      base = [...moviesWatchLaterList];
    } else {
      if (currentGenre && currentGenre !== "All" && genreMovies) {
        base = genreMovies.filter((movie) => {
          const movieFirstGenre = Array.isArray(movie.genres)
            ? movie.genres[0] // Primer elemento del array
            : typeof movie.genres === "string"
              ? movie.genres // String completo
              : null;
          return movieFirstGenre === currentGenre;
        });
      } else {
        // Usar películas normales
        base = [...movies];
      }
    }

    // Filtrar localmente por género para "watched" y "watchLater"
    if (filterStatus !== "all" && currentGenre && currentGenre !== "All") {
      base = base.filter((movie) =>
        Array.isArray(movie.genres) && movie.genres.includes(currentGenre)
      );
    }

    // Filtrar localmente por búsqueda si es aplicable
    if (searchTerm.trim() !== "") {
      const lowerSearch = searchTerm.toLowerCase();
      base = base.filter(
        (movie) =>
          (typeof movie.title === "string" &&
            movie.title.toLowerCase().includes(lowerSearch)) ||
          (Array.isArray(movie.genres) &&
            movie.genres.some(
              (genre) =>
                typeof genre === "string" &&
                genre.toLowerCase().includes(lowerSearch),
            )),
      );
    }

    // Filtrar por rating
    const currentRating = selectedRatings[filterStatus];
    base = base.filter((movie) => inRatingRange(movie.rating, currentRating));

    // "Todas" sirve para descubrir: opcionalmente sin las ya vistas
    if (filterStatus === "all" && hideWatched) {
      const watched = new Set(moviesWatchedList.map((m) => m.id));
      base = base.filter((movie) => !watched.has(movie.id));
    }

    return base;
  }, [
    filterStatus,
    movies,
    moviesWatchedList,
    moviesWatchLaterList,
    searchTerm,
    selectedGenres,
    selectedRatings,
    watchedOrder,
    genreMovies,
    hideWatched,
  ]);
}
