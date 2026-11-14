import { Eye, Clock, Tv, PlayCircle } from "lucide-react";
import { Button } from "../../../shared/components/ui/button";

interface Props {
  filterStatus: "all" | "watched" | "watchLater" | "inProgress";
  setFilterStatus: (s: "all" | "watched" | "watchLater" | "inProgress") => void;
  stats: {
    total: number;
    watched: number;
    watchLater: number;
    inProgress: number;
  };
  disabled: boolean;
}

export function SeriesFilters({
  filterStatus,
  setFilterStatus,
  stats,
  disabled,
}: Props) {
  return (
    <div className="flex sm:justify-center gap-2 overflow-x-auto sm:flex-wrap -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <Button
        variant={filterStatus === "all" ? "default" : "outline"}
        disabled={disabled}
        size="sm"
        onClick={() => setFilterStatus("all")}
        className="shrink-0 gap-2 h-9 px-3 sm:px-4 rounded-lg font-medium transition-all hover:scale-105"
      >
        <Tv className="w-4 h-4" />
        Todas
        <span className="ml-1 px-2 py-0.5 bg-background/20 rounded-full text-xs font-bold">
          {stats.total}
        </span>
      </Button>
      <Button
        variant={filterStatus === "watched" ? "default" : "outline"}
        disabled={disabled}
        size="sm"
        onClick={() => setFilterStatus("watched")}
        className="shrink-0 gap-2 h-9 px-3 sm:px-4 rounded-lg font-medium transition-all hover:scale-105"
      >
        <Eye className="w-4 h-4" />
        Vistas
        <span className="ml-1 px-2 py-0.5 bg-background/20 rounded-full text-xs font-bold">
          {stats.watched}
        </span>
      </Button>
      <Button
        variant={filterStatus === "inProgress" ? "default" : "outline"}
        disabled={disabled}
        size="sm"
        onClick={() => setFilterStatus("inProgress")}
        className="shrink-0 gap-2 h-9 px-3 sm:px-4 rounded-lg font-medium transition-all hover:scale-105"
      >
        <PlayCircle className="w-4 h-4" />
        En Progreso
        <span className="ml-1 px-2 py-0.5 bg-background/20 rounded-full text-xs font-bold">
          {stats.inProgress}
        </span>
      </Button>
      <Button
        variant={filterStatus === "watchLater" ? "default" : "outline"}
        disabled={disabled}
        size="sm"
        onClick={() => setFilterStatus("watchLater")}
        className="shrink-0 gap-2 h-9 px-3 sm:px-4 rounded-lg font-medium transition-all hover:scale-105"
      >
        <Clock className="w-4 h-4" />
        Pendientes
        <span className="ml-1 px-2 py-0.5 bg-background/20 rounded-full text-xs font-bold">
          {stats.watchLater}
        </span>
      </Button>
    </div>
  );
}
