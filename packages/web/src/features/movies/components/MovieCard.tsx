import { memo } from "react";
import { Eye, EyeOff, Clock, Loader2 } from "lucide-react";
import type { Movie } from "../../../interfaces/Movie";
import { Badge } from "../../../shared/components/ui/badge";
import { Button } from "../../../shared/components/ui/button";
import type { User } from "../../../interfaces/User";
import { PosterCard } from "./PosterCard";

interface Props {
  movie: Movie;
  incrementWatchCount: (id: string) => void;
  resetWatchCount: (id: string) => void;
  toggleWatchLater: (id: string) => void;
  user: User | null;
  openLoginModal: () => void;
  isProcessing?: boolean;
}

export const MovieCard = memo(function MovieCard({
  movie,
  incrementWatchCount,
  resetWatchCount,
  toggleWatchLater,
  user,
  openLoginModal,
  isProcessing,
}: Props) {
  const watched = movie.watchCount > 0;
  const withUser = (action: (id: string) => void) => () =>
    user ? action(movie.id) : openLoginModal();

  return (
    <PosterCard
      to={`/movie/${movie.id}`}
      title={movie.title}
      poster={movie.poster}
      year={movie.year}
      genres={movie.genres}
      rating={movie.rating}
      badges={
        <>
          {watched && (
            <Badge className="border-0 bg-watched text-background">
              <Eye aria-hidden="true" />
              Vista{movie.watchCount > 1 ? ` ${movie.watchCount}×` : ""}
            </Badge>
          )}
          {movie.watchLater && (
            <Badge className="border-0 bg-watchlist text-background">
              <Clock aria-hidden="true" />
              Pendiente
            </Badge>
          )}
        </>
      }
    >
      <Button
        variant="secondary"
        onClick={withUser(incrementWatchCount)}
        disabled={isProcessing}
        className="h-10 min-w-0 flex-1 gap-1.5 px-2 text-xs"
        aria-label={watched ? `Marcar otra vez como vista: ${movie.title}` : `Marcar como vista: ${movie.title}`}
      >
        {isProcessing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Eye aria-hidden="true" />}
        <span className="truncate">{watched ? "Otra vez" : "Marcar vista"}</span>
      </Button>
      {watched ? (
        <Button
          variant="outline"
          onClick={() => resetWatchCount(movie.id)}
          disabled={isProcessing}
          className="h-10 w-10 p-0 text-muted-foreground hover:text-destructive"
          title="Quitar de vistas"
          aria-label={`Quitar de vistas: ${movie.title}`}
        >
          <EyeOff aria-hidden="true" />
        </Button>
      ) : (
        <Button
          variant="outline"
          onClick={withUser(toggleWatchLater)}
          disabled={isProcessing}
          aria-pressed={!!movie.watchLater}
          className={`h-10 w-10 p-0 ${movie.watchLater ? "border-watchlist text-watchlist" : ""}`}
          title={movie.watchLater ? "Quitar de pendientes" : "Ver después"}
          aria-label={`${movie.watchLater ? "Quitar de pendientes" : "Añadir a pendientes"}: ${movie.title}`}
        >
          <Clock aria-hidden="true" />
        </Button>
      )}
    </PosterCard>
  );
});
