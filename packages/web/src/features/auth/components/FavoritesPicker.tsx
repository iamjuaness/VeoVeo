import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../../../shared/components/ui/dialog";
import { Input } from "../../../shared/components/ui/input";
import { searchMovies } from "../../movies/services/imdb";
import { saveFavorites } from "../../social/services/social";
import type { MediaSummary, MediaType } from "../../social/types";
import { PosterImage } from "./ProfilePoster";

export const MAX_FAVORITES = 4;

// The search endpoint returns films and series together
const TYPES: Record<string, MediaType> = {
  movie: "movie",
  tvMovie: "movie",
  short: "movie",
  video: "movie",
  tvSpecial: "movie",
  tvSeries: "series",
  tvMiniSeries: "series",
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  favorites: MediaSummary[];
}

export function FavoritesPicker({ open, onOpenChange, favorites }: Props) {
  const queryClient = useQueryClient();
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setQuery(term.trim()), 350);
    return () => clearTimeout(t);
  }, [term]);

  const results = useQuery({
    queryKey: ["favoriteSearch", query],
    queryFn: () => searchMovies(query),
    enabled: open && query.length >= 2,
  });

  const save = useMutation({
    mutationFn: (items: MediaSummary[]) => saveFavorites(items.map((i) => ({ mediaId: i.id, mediaType: i.type }))),
    // awaited so the buttons stay disabled until the new list arrives
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["profile"] }),
    onError: () => toast.error("No pudimos guardar tus favoritas. Inténtalo de nuevo."),
  });

  const full = favorites.length >= MAX_FAVORITES;
  const found = (results.data ?? []).filter((r) => TYPES[r.type ?? ""] && !favorites.some((f) => f.id === r.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(80dvh,720px)] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tus favoritas</DialogTitle>
          <DialogDescription>
            {full ? "Ya tienes 4. Quita una para añadir otra." : `Elige hasta ${MAX_FAVORITES} películas o series.`}
          </DialogDescription>
        </DialogHeader>

        {favorites.length > 0 && (
          <ul className="grid grid-cols-4 gap-2 sm:gap-4">
            {favorites.map((f) => (
              <li key={f.id} className="flex flex-col gap-1">
                <div className="mx-auto w-full max-w-24">
                  <PosterImage src={f.poster} title={f.title} />
                </div>
                <button
                  type="button"
                  disabled={save.isPending}
                  onClick={() => save.mutate(favorites.filter((x) => x.id !== f.id))}
                  aria-label={`Quitar de favoritas: ${f.title}`}
                  className="flex h-10 items-center justify-center gap-1 rounded-lg text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-destructive disabled:opacity-50"
                >
                  <X className="size-4" aria-hidden="true" /> Quitar
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            aria-label="Buscar título"
            placeholder="Buscar película o serie"
            className="h-10 pl-9"
          />
        </div>

        <div className="min-h-32 flex-1 overflow-y-auto" aria-live="polite">
          {query.length < 2 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Escribe al menos 2 letras para buscar.</p>
          ) : results.isFetching ? (
            <Loader2 className="mx-auto my-6 size-6 animate-spin text-primary" aria-label="Buscando" />
          ) : found.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Sin resultados. Prueba con otro título.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-3 p-1 sm:grid-cols-4">
              {found.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    disabled={full || save.isPending}
                    onClick={() => save.mutate([...favorites, { id: r.id, type: TYPES[r.type ?? ""], title: r.title, poster: r.poster }])}
                    aria-label={`Añadir a favoritas: ${r.title}`}
                    className="group flex w-full flex-col gap-1 rounded-lg text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring disabled:opacity-50"
                  >
                    <PosterImage src={r.poster} title={r.title} />
                    <span className="line-clamp-1 text-sm font-semibold">{r.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {[r.year || null, TYPES[r.type ?? ""] === "series" ? "Serie" : "Película"].filter(Boolean).join(" · ")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
