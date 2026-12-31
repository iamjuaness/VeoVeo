import type { ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Button } from "../../../shared/components/ui/button";
import { Input } from "../../../shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../shared/components/ui/select";
import { genreLabels, movieGenres, type Genre } from "../../../shared/lib/genres";
import { RATING_OPTIONS } from "../../../shared/lib/ratings";
import { MovieCardSkeleton } from "./MovieCardSkeleton";

/** Search, filters and states shared by the film and series catalogs. */

export const GRID_CLASS = "grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

export function GridSkeleton() {
  return (
    <div className={GRID_CLASS} aria-busy="true">
      {Array.from({ length: 12 }).map((_, i) => (
        <MovieCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function CatalogSearch({
  label,
  searchTerm,
  setSearchTerm,
  performSearch,
  className = "",
}: {
  label: string;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  performSearch: (query: string) => void;
  className?: string;
}) {
  return (
    <form
      role="search"
      autoComplete="off"
      className={`flex w-full max-w-2xl gap-2 ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        performSearch(searchTerm);
      }}
    >
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          aria-label={label}
          placeholder={label}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="h-11 rounded-lg bg-card pl-10"
        />
      </div>
      <Button type="submit" className="h-11" aria-label="Buscar">
        <Search aria-hidden="true" />
        <span className="hidden sm:inline">Buscar</span>
      </Button>
    </form>
  );
}

export function StatusTabs<T extends string>({
  tabs,
  value,
  onChange,
  disabled,
}: {
  tabs: { value: T; label: string; count: number }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label="Mi estado" className="scrollbar-hide -mx-4 flex overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          aria-pressed={value === tab.value}
          disabled={disabled}
          onClick={() => onChange(tab.value)}
          className={`flex h-11 shrink-0 items-center gap-2 border-b-[3px] px-3 text-sm font-semibold transition-colors disabled:opacity-50 ${
            value === tab.value
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          {tab.label}
          <span className="rounded-md bg-muted px-1.5 text-xs">{tab.count.toLocaleString("es-ES")}</span>
        </button>
      ))}
    </div>
  );
}

export function CatalogFilters({
  title,
  searching,
  onClearSearch,
  genre,
  onGenreChange,
  rating,
  onRatingChange,
  children,
}: {
  title: string;
  searching: boolean;
  onClearSearch: () => void;
  genre: Genre;
  onGenreChange: (genre: Genre) => void;
  rating: string;
  onRatingChange: (rating: string) => void;
  children?: ReactNode;
}) {
  return (
    <div className="z-30 flex flex-col gap-3 bg-background py-3 lg:sticky lg:top-[72px] lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h2 className="text-xl font-bold [overflow-wrap:anywhere]">{title}</h2>
        {searching && (
          <Button variant="ghost" onClick={onClearSearch}>
            <X aria-hidden="true" />
            Limpiar búsqueda
          </Button>
        )}
      </div>
      <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
        <Select value={genre} onValueChange={(v) => onGenreChange(v as Genre)}>
          <SelectTrigger aria-label="Género" className="h-10 w-full min-w-0 sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {movieGenres.map((g) => (
              <SelectItem key={g} value={g}>
                {g === "All" ? "Todos los géneros" : genreLabels[g]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={rating} onValueChange={onRatingChange}>
          <SelectTrigger aria-label="Calificación" className="h-10 w-full min-w-0 sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RATING_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.value === "All" ? "Toda calificación" : o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {children}
      </div>
    </div>
  );
}

const HINTS = {
  all: "Prueba con otro género o calificación.",
  watched: "Marca algo del catálogo como visto o cambia los filtros.",
  watchLater: "Guarda títulos con el botón del reloj o cambia los filtros.",
  inProgress: "Marca episodios de una serie o cambia los filtros.",
};

export function CatalogEmpty({
  noun,
  status,
  searchTerm,
  searchError,
  onClear,
}: {
  noun: "películas" | "series";
  status: keyof typeof HINTS;
  searchTerm: string;
  searchError?: string | null;
  onClear: () => void;
}) {
  return (
    <div className="mx-auto max-w-md px-4 py-12 text-center" role={searchError ? "alert" : undefined}>
      <Search className="mx-auto mb-4 h-10 w-10 text-muted-foreground" aria-hidden="true" />
      <h3 className="mb-2 text-xl font-bold">
        {searchError ? "La búsqueda falló" : `No hay ${noun} aquí`}
      </h3>
      <p className="text-muted-foreground">
        {searchError || (searchTerm ? `Nada coincide con "${searchTerm}". Prueba con otro título.` : HINTS[status])}
      </p>
      {(searchError || searchTerm) && (
        <Button variant="outline" onClick={onClear} className="mt-4">
          Limpiar búsqueda
        </Button>
      )}
    </div>
  );
}
