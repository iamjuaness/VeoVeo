import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, useSearchParams, Link } from "react-router-dom";
import { Button } from "../../../shared/components/ui/button";
import { Card } from "../../../shared/components/ui/card";
import { Badge } from "../../../shared/components/ui/badge";
import {
  ArrowLeft,
  Trash2,
  Heart,
  Calendar,
  Globe,
  Lock,
  Loader2,
  Film,
  Tv,
  ExternalLink,
  MoreVertical,
  Edit2,
  Share2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  PlayCircle,
  Clock,
} from "lucide-react";
import { useMovies } from "../../movies/context/MoviesContext";
import { useSeries } from "../../series/context/SeriesContext";
import {
  getListById,
  deleteList,
  toggleLikeList,
  updateList,
  generateShareLink,
} from "../services/list";
import type { CustomList } from "@veoveo/shared";
import { useAuth } from "../../../features/auth/hooks/useAuth";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { CreateListModal } from "../components/lists/CreateListModal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../shared/components/ui/dropdown-menu";

export default function ListDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const shareToken = searchParams.get("token") || undefined;
  const navigate = useNavigate();
  const { user } = useAuth();

  const [list, setList] = useState<CustomList | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLiking, setIsLiking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [filter, setFilter] = useState<"all" | "pending" | "watched">("all");
  const { moviesWatchedList } = useMovies();
  const { seriesWatchedList, seriesInProgressList } = useSeries();

  // Viewer's own status for each title: watched, in progress (series) or pending
  const statusOf = useMemo(() => {
    const watched = new Set([...moviesWatchedList, ...seriesWatchedList].map((m) => m.id));
    const progress = new Set(seriesInProgressList.map((s) => s.id));
    return (mediaId: string) =>
      watched.has(mediaId) ? "watched" : progress.has(mediaId) ? "progress" : "pending";
  }, [moviesWatchedList, seriesWatchedList, seriesInProgressList]);

  useEffect(() => {
    if (id) {
      fetchList();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fetchList = async () => {
    setLoading(true);
    try {
      const data = await getListById(id!, shareToken);
      setList(data);
    } catch {
      toast.error("Error al cargar la lista");
      navigate("/social");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteList = async () => {
    if (
      !list ||
      !window.confirm("¿Estás seguro de que quieres eliminar esta lista?")
    )
      return;

    try {
      await deleteList(list._id || list.id || "");
      toast.success("Lista eliminada");
      navigate("/social?tab=lists", { replace: true });
    } catch {
      toast.error("Error al eliminar la lista");
    }
  };

  const handleToggleLike = async () => {
    if (!user || !list) return;

    setIsLiking(true);
    try {
      const { isLiked } = await toggleLikeList(list._id || list.id || "");
      const newLikes = isLiked
        ? [...list.likes, user.id]
        : list.likes.filter((id) => id !== user.id);

      setList({ ...list, likes: newLikes });
    } catch {
      toast.error("Error al dar like");
    } finally {
      setIsLiking(false);
    }
  };

  const handleRemoveItem = async (mediaId: string) => {
    if (!list || !list.items) return;

    try {
      const updatedItems = list.items.filter(
        (item) => item.mediaId !== mediaId,
      );
      const updatedList = await updateList(list._id || list.id || "", {
        items: updatedItems,
      });
      // keep local items: they carry durations the PUT response lacks
      setList({ ...updatedList, items: updatedItems });
      toast.success("Elemento eliminado de la lista");
    } catch {
      toast.error("Error al eliminar el elemento");
    }
  };

  const handleMove = async (mediaId: string, dir: -1 | 1) => {
    if (!list) return;
    const items = [...list.items];
    const i = items.findIndex((it) => it.mediaId === mediaId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    const previous = list;
    setList({ ...list, items });
    try {
      await updateList(list._id || list.id || "", { items });
    } catch {
      setList(previous);
      toast.error("Error al reordenar");
    }
  };

  const handleShare = async () => {
    if (!list) return;
    setIsSharing(true);
    try {
      const listId = list._id || list.id || "";
      const baseUrl = `${window.location.origin}/social/list/${listId}`;
      let shareUrl = baseUrl;

      if (!list.isPublic) {
        const { shareToken: newToken } = await generateShareLink(listId);
        shareUrl = `${baseUrl}?token=${newToken}`;
      }

      await navigator.clipboard.writeText(shareUrl);
      toast.success("Enlace copiado al portapapeles");
    } catch {
      toast.error("Error al generar el enlace");
    } finally {
      setIsSharing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  if (!list) return null;

  const isOwner = user?.id === list.userId;
  const hasLiked = user && list.likes.includes(user.id);
  const watchedCount = user ? list.items.filter((it) => statusOf(it.mediaId) === "watched").length : 0;
  const movies = list.items.filter((it) => it.mediaType === "movie");
  const seriesCount = list.items.length - movies.length;
  const totalSecs = movies.reduce((a, it) => a + (it.duration || 0), 0);
  const pendingSecs = movies
    .filter((it) => statusOf(it.mediaId) !== "watched")
    .reduce((a, it) => a + (it.duration || 0), 0);
  const visibleItems =
    filter === "all" || !user
      ? list.items
      : list.items.filter((it) => (statusOf(it.mediaId) === "watched") === (filter === "watched"));

  return (
    <div className="min-h-screen bg-background pb-28 lg:pb-8">
      <div className="relative overflow-hidden bg-muted/30 border-b">
        <div className="absolute inset-0 bg-linear-to-b from-primary/5 to-transparent" />

        <div className="container mx-auto px-4 py-12 relative z-10">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
            className="mb-8 gap-2 rounded-xl"
          >
            <ArrowLeft className="w-4 h-4" />
            VOLVER
          </Button>

          <div className="flex flex-col md:flex-row gap-8 items-start">
            <div className="w-40 sm:w-48 md:w-64 mx-auto md:mx-0 aspect-square rounded-3xl overflow-hidden bg-muted border shadow-2xl shrink-0 grid grid-cols-2">
              {list.items.slice(0, 4).map((item, i) => (
                <img
                  key={i}
                  src={item.mediaPoster || "/placeholder.svg"}
                  className="w-full h-full object-cover"
                  alt="" loading="lazy" decoding="async" />
              ))}
              {list.items.length === 0 && (
                <div className="col-span-2 flex items-center justify-center text-muted-foreground">
                  <Film className="w-12 h-12 opacity-20" />
                </div>
              )}
            </div>

            <div className="flex-1 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Badge
                  variant={list.isPublic ? "outline" : "secondary"}
                  className="rounded-lg gap-1.5 px-3 py-1 uppercase font-black text-[10px]"
                >
                  {list.isPublic ? (
                    <Globe className="w-3 h-3" />
                  ) : (
                    <Lock className="w-3 h-3" />
                  )}
                  {list.isPublic ? "Pública" : "Privada"}
                </Badge>
                <Badge
                  variant="secondary"
                  className="rounded-lg gap-1.5 px-3 py-1 uppercase font-black text-[10px]"
                >
                  <Calendar className="w-3 h-3" />
                  {formatDistanceToNow(new Date(list.updatedAt), {
                    addSuffix: true,
                    locale: es,
                  })}
                </Badge>
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-6xl break-words font-black tracking-tight leading-none uppercase italic">
                {list.title}
              </h1>

              {list.description && (
                <p className="text-lg text-muted-foreground max-w-2xl">
                  {list.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-bold text-muted-foreground">
                <span>
                  {movies.length} películas · {seriesCount} series
                </span>
                {totalSecs > 0 && (
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    {formatSecs(totalSecs)} de películas
                    {user && pendingSecs > 0 && pendingSecs < totalSecs && ` · ${formatSecs(pendingSecs)} pendientes`}
                  </span>
                )}
              </div>

              {user && list.items.length > 0 && (
                <div className="max-w-md space-y-1.5">
                  <div className="flex justify-between text-xs font-black uppercase">
                    <span>Tu progreso</span>
                    <span>
                      {watchedCount}/{list.items.length} vistas
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${(watchedCount / list.items.length) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-4">
                <Button
                  onClick={handleToggleLike}
                  disabled={isLiking || !user}
                  variant={hasLiked ? "default" : "outline"}
                  className={`rounded-2xl gap-2 font-bold px-6 transition-all ${hasLiked ? "bg-red-500 hover:bg-red-600 text-white" : ""}`}
                >
                  <Heart
                    className={`w-5 h-5 ${hasLiked ? "fill-current" : ""}`}
                  />
                  {list.likes.length} LIKES
                </Button>

                {isOwner && (
                  <>
                    <Button
                      variant="outline"
                      className="rounded-2xl gap-2 font-bold px-6"
                      onClick={handleShare}
                      disabled={isSharing}
                    >
                      {isSharing ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Share2 className="w-5 h-5" />
                      )}
                      COMPARTIR
                    </Button>

                    <Button
                      variant="outline"
                      className="rounded-2xl gap-2 font-bold px-6"
                      onClick={() => setIsEditing(true)}
                    >
                      <Edit2 className="w-5 h-5" />
                      EDITAR
                    </Button>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="rounded-2xl h-12 w-12 border"
                        >
                          <MoreVertical className="w-5 h-5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="rounded-2xl">
                        <DropdownMenuItem
                          className="text-red-500 focus:text-red-500 gap-2 font-bold"
                          onClick={handleDeleteList}
                        >
                          <Trash2 className="w-4 h-4" />
                          ELIMINAR LISTA
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <h2 className="text-2xl font-black tracking-tighter uppercase italic">
            CONTENIDO ({visibleItems.length})
          </h2>
          {user && list.items.length > 0 && (
            <div className="flex gap-2">
              {(
                [
                  ["all", "Todas"],
                  ["pending", "Pendientes"],
                  ["watched", "Vistas"],
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  size="sm"
                  variant={filter === value ? "default" : "outline"}
                  className="rounded-xl font-bold"
                  onClick={() => setFilter(value)}
                >
                  {label}
                </Button>
              ))}
            </div>
          )}
        </div>

        {list.items.length === 0 ? (
          <div className="text-center py-20 bg-muted/20 rounded-3xl border-2 border-dashed">
            <Film className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
            <h3 className="text-xl font-bold mb-2 uppercase">
              Tu lista está vacía
            </h3>
            <p className="text-muted-foreground mb-8">
              Empieza a añadir películas o series desde sus páginas de detalle.
            </p>
            <div className="flex justify-center gap-4">
              <Link to="/home">
                <Button className="rounded-2xl font-bold">VER PELÍCULAS</Button>
              </Link>
              <Link to="/series">
                <Button variant="outline" className="rounded-2xl font-bold">
                  VER SERIES
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
            {visibleItems.map((item) => {
              const status = user ? statusOf(item.mediaId) : null;
              const index = list.items.indexOf(item);
              return (
              <Card
                key={item.mediaId}
                className="group relative rounded-3xl overflow-hidden border-0 bg-transparent shadow-none hover:-translate-y-2 transition-all duration-300"
              >
                <div className="aspect-2/3 relative rounded-3xl overflow-hidden shadow-xl">
                  <img
                    src={item.mediaPoster || "/placeholder.svg"}
                    alt={item.mediaTitle}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" loading="lazy" decoding="async" />
                  <div className="absolute inset-0 bg-linear-to-t from-black/80 via-transparent to-transparent [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex flex-col justify-end p-3 gap-2">
                    {isOwner && filter === "all" && list.items.length > 1 && (
                      <div className="flex justify-between">
                        <Button
                          size="icon"
                          variant="secondary"
                          className="rounded-xl h-8 w-8"
                          disabled={index === 0}
                          aria-label="Mover antes"
                          onClick={() => handleMove(item.mediaId, -1)}
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="secondary"
                          className="rounded-xl h-8 w-8"
                          disabled={index === list.items.length - 1}
                          aria-label="Mover después"
                          onClick={() => handleMove(item.mediaId, 1)}
                        >
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Link
                        to={`/${item.mediaType}/${item.mediaId}`}
                        className="flex-1"
                      >
                        <Button className="w-full rounded-xl bg-white text-black hover:bg-white/90 font-bold text-xs gap-1.5 h-10">
                          <ExternalLink className="w-3 h-3" />
                          VER
                        </Button>
                      </Link>
                      {isOwner && (
                        <Button
                          variant="destructive"
                          size="icon"
                          className="rounded-xl h-10 w-10"
                          onClick={(e) => {
                            e.preventDefault();
                            handleRemoveItem(item.mediaId);
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="absolute top-3 left-3">
                    <Badge className="bg-black/60 backdrop-blur-md border-white/20 text-white font-black text-[9px] px-2 py-0.5 rounded-lg">
                      {item.mediaType === "movie" ? (
                        <Film className="w-3 h-3 mr-1" />
                      ) : (
                        <Tv className="w-3 h-3 mr-1" />
                      )}
                      {item.mediaType === "movie" ? "FILM" : "SERIES"}
                    </Badge>
                  </div>
                  {status && status !== "pending" && (
                    <div className="absolute top-10 left-3">
                      <Badge
                        className={`backdrop-blur-md border-0 text-white font-black text-[9px] px-2 py-0.5 rounded-lg ${status === "watched" ? "bg-green-600/90" : "bg-amber-500/90"}`}
                      >
                        {status === "watched" ? (
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                        ) : (
                          <PlayCircle className="w-3 h-3 mr-1" />
                        )}
                        {status === "watched" ? "VISTA" : "EN PROGRESO"}
                      </Badge>
                    </div>
                  )}
                </div>
                <div className="pt-4 px-1">
                  <h3
                    className="font-black text-sm uppercase italic wrap-break-words group-hover:text-primary transition-colors"
                    title={item.mediaTitle}
                  >
                    {item.mediaTitle}
                  </h3>
                  {item.duration ? (
                    <p className="text-xs text-muted-foreground font-bold">
                      {formatSecs(item.duration)}
                      {item.mediaType === "series" && " / ep."}
                    </p>
                  ) : null}
                </div>
              </Card>
              );
            })}
          </div>
        )}
      </div>

      <CreateListModal
        open={isEditing}
        onOpenChange={setIsEditing}
        onSuccess={fetchList}
        editingList={list}
      />
    </div>
  );
}

function formatSecs(secs: number) {
  const h = Math.floor(secs / 3600);
  const m = Math.round((secs % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}
