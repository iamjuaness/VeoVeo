import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, useSearchParams, Link } from "react-router-dom";
import { Button } from "../../../shared/components/ui/button";
import { AppHeader } from "../../../shared/components/layout/AppHeader";
import {
  ArrowLeft,
  Trash2,
  Heart,
  Globe,
  Lock,
  Loader2,
  Film,
  Tv,
  MoreVertical,
  Edit2,
  Share2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  PlayCircle,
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
import { useGoBack } from "../../../shared/lib/useGoBack";
import { RetryError } from "../../../shared/components/common/RetryError";
import { LoginRequired } from "../../../shared/components/common/LoginRequired";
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
  const goBack = useGoBack(user ? "/social" : "/home");
  const [loadError, setLoadError] = useState("");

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
  }, [id, user?.id]);

  const fetchList = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await getListById(id!, shareToken);
      setList(data);
    } catch (err) {
      setList(null);
      setLoadError((err as Error).message);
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

  if (!list) {
    // A guest can own the private list: offer the login first
    if (!user && /^(401|403)/.test(loadError)) return <LoginRequired />;
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 text-center">
        <h1 className="text-2xl font-bold">Lista no disponible</h1>
        {/^(401|403|404)/.test(loadError) ? (
          <p className="text-muted-foreground my-4">Es privada o ya no existe.</p>
        ) : (
          <RetryError message="Revisa tu conexión." onRetry={fetchList} />
        )}
        <Button variant="ghost" onClick={goBack}>
          Volver
        </Button>
      </div>
    );
  }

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
      <AppHeader />
      <main className="container mx-auto px-4 pt-20">
        <Button variant="ghost" onClick={goBack} className="-ml-3 mb-4">
          <ArrowLeft /> Volver
        </Button>

        <header className="space-y-3 border-b pb-6">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            {list.isPublic ? <Globe className="size-4" /> : <Lock className="size-4" />}
            {list.isPublic ? "Pública" : "Privada"} · actualizada{" "}
            {formatDistanceToNow(new Date(list.updatedAt), { addSuffix: true, locale: es })}
          </p>
          <h1 className="text-3xl font-extrabold break-words sm:text-4xl">{list.title}</h1>
          {list.description && <p className="max-w-2xl text-muted-foreground">{list.description}</p>}
          <p className="text-sm text-muted-foreground">
            {movies.length} películas · {seriesCount} series
            {totalSecs > 0 && ` · ${formatSecs(totalSecs)} de películas`}
            {totalSecs > 0 && user && pendingSecs > 0 && pendingSecs < totalSecs && ` · ${formatSecs(pendingSecs)} pendientes`}
          </p>

          {user && list.items.length > 0 && (
            <div className="max-w-md space-y-1.5">
              <p className="text-xs font-semibold">
                Tu progreso: {watchedCount}/{list.items.length} vistas
              </p>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-watched" style={{ width: `${(watchedCount / list.items.length) * 100}%` }} />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            <Button onClick={handleToggleLike} disabled={isLiking || !user} variant={hasLiked ? "default" : "outline"} aria-pressed={!!hasLiked}>
              <Heart className={hasLiked ? "fill-current" : ""} />
              {list.likes.length} me gusta
            </Button>
            {isOwner && (
              <>
                <Button variant="outline" onClick={handleShare} disabled={isSharing}>
                  {isSharing ? <Loader2 className="animate-spin" /> : <Share2 />}
                  Compartir
                </Button>
                <Button variant="outline" onClick={() => setIsEditing(true)}>
                  <Edit2 /> Editar
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="size-10 p-0" aria-label="Más acciones">
                      <MoreVertical />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem variant="destructive" onClick={handleDeleteList}>
                      <Trash2 /> Eliminar lista
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-4 py-6">
          <h2 className="text-2xl font-bold">Contenido ({visibleItems.length})</h2>
          {user && list.items.length > 0 && (
            <div className="flex gap-2">
              {(
                [
                  ["all", "Todas"],
                  ["pending", "Pendientes"],
                  ["watched", "Vistas"],
                ] as const
              ).map(([value, label]) => (
                <Button key={value} variant={filter === value ? "default" : "outline"} aria-pressed={filter === value} onClick={() => setFilter(value)}>
                  {label}
                </Button>
              ))}
            </div>
          )}
        </div>

        {list.items.length === 0 ? (
          <div className="rounded-xl border border-dashed px-4 py-12 text-center">
            <p className="text-muted-foreground">La lista está vacía. Añade títulos desde su página de detalle.</p>
            <div className="mt-4 flex justify-center gap-2">
              <Button asChild><Link to="/home">Ver películas</Link></Button>
              <Button asChild variant="outline"><Link to="/series">Ver series</Link></Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {visibleItems.map((item) => {
              const status = user ? statusOf(item.mediaId) : null;
              const index = list.items.indexOf(item);
              return (
                <article key={item.mediaId} className="space-y-2">
                  <Link to={`/${item.mediaType}/${item.mediaId}`} className="relative block">
                    <img
                      src={item.mediaPoster || "/placeholder.svg"}
                      alt={item.mediaTitle}
                      className="aspect-2/3 w-full rounded-lg border object-cover hover:border-primary"
                      loading="lazy"
                      decoding="async"
                    />
                    {status && status !== "pending" && (
                      <span className="absolute left-2 top-2 flex items-center gap-1 rounded-lg bg-black/70 px-2 py-1 text-xs font-semibold text-white">
                        {status === "watched" ? <CheckCircle2 className="size-3" /> : <PlayCircle className="size-3" />}
                        {status === "watched" ? "Vista" : "En progreso"}
                      </span>
                    )}
                  </Link>
                  <h3 className="text-sm font-semibold break-words">{item.mediaTitle}</h3>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    {item.mediaType === "movie" ? <Film className="size-3" /> : <Tv className="size-3" />}
                    {item.mediaType === "movie" ? "Película" : "Serie"}
                    {item.duration ? ` · ${formatSecs(item.duration)}${item.mediaType === "series" ? " / ep." : ""}` : ""}
                  </p>
                  {isOwner && (
                    <div className="flex gap-1">
                      {filter === "all" && list.items.length > 1 && (
                        <>
                          <Button variant="outline" className="size-10 p-0" disabled={index === 0} aria-label="Mover antes" onClick={() => handleMove(item.mediaId, -1)}>
                            <ChevronLeft />
                          </Button>
                          <Button variant="outline" className="size-10 p-0" disabled={index === list.items.length - 1} aria-label="Mover después" onClick={() => handleMove(item.mediaId, 1)}>
                            <ChevronRight />
                          </Button>
                        </>
                      )}
                      <Button variant="ghost" className="ml-auto size-10 p-0 text-destructive" aria-label={`Quitar ${item.mediaTitle} de la lista`} onClick={() => handleRemoveItem(item.mediaId)}>
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      <CreateListModal open={isEditing} onOpenChange={setIsEditing} onSuccess={fetchList} editingList={list} />
    </div>
  );
}

function formatSecs(secs: number) {
  const h = Math.floor(secs / 3600);
  const m = Math.round((secs % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}
