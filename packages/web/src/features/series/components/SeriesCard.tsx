import { memo } from "react";
import { Eye, EyeOff, Clock, Tv, Loader2 } from "lucide-react";
import type { Series } from "../../../interfaces/Series";
import { Badge } from "../../../shared/components/ui/badge";
import { Button } from "../../../shared/components/ui/button";
import type { User } from "../../../interfaces/User";
import { PosterCard } from "../../movies/components/PosterCard";

interface Props {
  series: Series;
  toggleWatchLater: (id: string) => void;
  markAsWatched?: (id: string) => void;
  resetWatched?: (id: string) => void;
  user: User | null;
  openLoginModal: () => void;
  watched?: boolean;
  inProgress?: boolean;
  isProcessing?: boolean;
}

export const SeriesCard = memo(function SeriesCard({
  series,
  toggleWatchLater,
  markAsWatched,
  resetWatched,
  user,
  openLoginModal,
  watched = false,
  inProgress = false,
  isProcessing = false,
}: Props) {
  const withUser = (action?: (id: string) => void) => () =>
    user ? action?.(series.id) : openLoginModal();

  return (
    <PosterCard
      to={`/series/${series.id}`}
      title={series.title}
      poster={series.poster}
      year={series.year}
      endYear={series.endYear}
      genres={series.genres}
      rating={series.rating}
      badges={
        <>
          {inProgress && !watched && (
            <Badge variant="secondary">
              <Tv aria-hidden="true" />
              En progreso
            </Badge>
          )}
          {watched && (
            <Badge className="border-0 bg-watched text-background">
              <Eye aria-hidden="true" />
              Vista
            </Badge>
          )}
          {series.watchLater && (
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
        onClick={withUser(markAsWatched)}
        disabled={isProcessing}
        className="h-10 min-w-0 flex-1 gap-1.5 px-2 text-xs"
        aria-label={watched ? `Vista: ${series.title}` : `Marcar como vista: ${series.title}`}
      >
        {isProcessing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Eye aria-hidden="true" />}
        <span className="truncate">{watched ? "Vista" : "Marcar vista"}</span>
      </Button>
      {watched && resetWatched && (
        <Button
          variant="outline"
          onClick={() => resetWatched(series.id)}
          disabled={isProcessing}
          className="h-10 w-10 p-0 text-muted-foreground hover:text-destructive"
          title="Quitar de vistas"
          aria-label={`Quitar de vistas: ${series.title}`}
        >
          <EyeOff aria-hidden="true" />
        </Button>
      )}
      {!watched && !inProgress && (
        <Button
          variant="outline"
          onClick={withUser(toggleWatchLater)}
          disabled={isProcessing}
          aria-pressed={!!series.watchLater}
          className={`h-10 w-10 p-0 ${series.watchLater ? "border-watchlist text-watchlist" : ""}`}
          title={series.watchLater ? "Quitar de pendientes" : "Ver después"}
          aria-label={`${series.watchLater ? "Quitar de pendientes" : "Añadir a pendientes"}: ${series.title}`}
        >
          <Clock aria-hidden="true" />
        </Button>
      )}
    </PosterCard>
  );
});
