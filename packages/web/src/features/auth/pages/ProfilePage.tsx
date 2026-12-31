import { useEffect, useState, type ReactNode } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Facebook, Instagram, Loader2, Lock, MessageSquare, Pencil, Plus, Settings, Share2, Star, Twitter, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../hooks/useAuth";
import { getUserProfile } from "../../social/services/social";
import { getUserMovieStatus } from "../../movies/services/movie";
import { useSocial } from "../../social/context/SocialContext";
import type { UserProfile } from "../../social/types";
import { Avatar, AvatarFallback, AvatarImage } from "../../../shared/components/ui/avatar";
import { Button } from "../../../shared/components/ui/button";
import { AppHeader } from "../../../shared/components/layout/AppHeader";
import { RetryError } from "../../../shared/components/common/RetryError";
import { predefinedAvatars } from "../../../shared/components/common/PredefinedAvatars";
import { ModalSettings } from "../components/ModalSettings";
import { FavoritesPicker, MAX_FAVORITES } from "../components/FavoritesPicker";
import { PosterImage, PosterLink, mediaPath } from "../components/ProfilePoster";

const SOCIALS = [
  ["instagram", "Instagram", Instagram, "https://instagram.com/"],
  ["twitter", "Twitter", Twitter, "https://twitter.com/"],
  ["facebook", "Facebook", Facebook, "https://facebook.com/"],
] as const;

const POSTER_GRID = "grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 sm:gap-4";

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-4 flex min-h-10 items-center justify-between gap-4 border-b pb-2">
        <h2 className="text-xl font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Empty section. Says what to do next on the own profile. */
function Empty({ children, to, cta }: { children: ReactNode; to?: string; cta?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <p className="text-sm text-muted-foreground">{children}</p>
      {to && cta && (
        <Button asChild variant="outline">
          <Link to={to}>{cta}</Link>
        </Button>
      )}
    </div>
  );
}

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser, accessToken, setUser } = useAuth();
  const myId: string | undefined = currentUser?.id || (currentUser as any)?._id;
  const userId = id || myId;
  const isOwnProfile = !id || id === myId;

  const [showSettings, setShowSettings] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [allReviews, setAllReviews] = useState(false);
  const [sending, setSending] = useState(false);
  const { friends, sentRequests, requests, sendRequest } = useSocial();

  const { data: profile, isPending, isError, refetch } = useQuery<UserProfile>({
    queryKey: ["profile", myId, userId],
    queryFn: () => getUserProfile(userId!),
    enabled: !!accessToken && !!userId,
    staleTime: 0,
  });

  const { data: status } = useQuery({
    // same key as MoviesContext, so the cache is shared
    queryKey: ["userMovieStatus", currentUser?.id],
    queryFn: getUserMovieStatus,
    enabled: !!accessToken && isOwnProfile,
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  if (isError || isPending) {
    return (
      <div className="min-h-dvh bg-background">
        <AppHeader />
        <main className="container mx-auto px-4 pt-32">
          {isError ? (
            <RetryError message="No pudimos cargar este perfil." onRetry={() => refetch()} />
          ) : (
            <Loader2 className="mx-auto size-10 animate-spin text-primary" aria-label="Cargando perfil" />
          )}
        </main>
      </div>
    );
  }

  const favorites = (profile.favorites ?? []).slice(0, MAX_FAVORITES);
  const recent = profile.recentlyWatched ?? [];
  const reviews = profile.reviews ?? [];
  const lists = profile.lists ?? [];
  const watchLater: any[] = status?.watchLater ?? [];
  const stats = profile.stats ?? { friendsCount: 0 };

  const numbers = [
    ["Películas", stats.moviesWatched],
    ["Series", stats.seriesWatched],
    ["Horas", stats.hoursWatched === undefined ? undefined : Math.round(stats.hoursWatched)],
    ["Reseñas", stats.reviewsCount],
    ["Amigos", stats.friendsCount],
  ].filter(([, value]) => value !== undefined);

  const relation = (() => {
    if (profile.isFriend || friends.some((f) => f && (f._id === id || f.id === id))) return "friends";
    const matches = (r: any, k: "to" | "from") => (r?.[k]?._id || r?.[k]) === id && r.status === "pending";
    if (sentRequests.some((r) => matches(r, "to"))) return "sent";
    if (requests.some((r) => matches(r, "from"))) return "received";
    return "none";
  })();

  const shareProfile = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/profile/${myId}`);
      toast.success("Enlace copiado");
    } catch {
      toast.error("No pudimos copiar el enlace");
    }
  };

  const addFriend = async () => {
    if (relation === "received") return navigate("/social?tab=requests");
    setSending(true);
    try {
      await sendRequest(id!);
    } catch {
      toast.error("No pudimos enviar la solicitud");
    } finally {
      setSending(false);
    }
  };

  // same fallback as the header: old accounts can have an avatar that no longer exists
  const avatar = (predefinedAvatars.find((a) => a.id === profile.selectedAvatar) ?? predefinedAvatars[0]).url;

  return (
    <div className="min-h-dvh bg-background pb-28 lg:pb-10">
      <AppHeader />
      <main className="container mx-auto max-w-5xl px-4 pt-20">
        {!isOwnProfile && (
          <Button variant="ghost" className="-ml-3 h-10" onClick={() => navigate(-1)}>
            <ArrowLeft /> Volver
          </Button>
        )}

        <header className="flex flex-col gap-4 pt-4 sm:flex-row sm:items-start sm:gap-6">
          <Avatar className="size-24 shrink-0 sm:size-32">
            <AvatarImage src={avatar} alt="" className="object-cover" />
            <AvatarFallback className="text-2xl">{profile.name?.slice(0, 2)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-extrabold break-words sm:text-4xl">{profile.name}</h1>
            {profile.bio && <p className="mt-2 max-w-prose text-muted-foreground break-words">{profile.bio}</p>}
            <div className="-ml-2.5 flex">
              {SOCIALS.map(([key, label, Icon, base]) =>
                profile.socialLinks?.[key] ? (
                  <a key={key} href={base + encodeURIComponent(profile.socialLinks[key])} target="_blank" rel="noopener noreferrer" aria-label={label} className="flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground">
                    <Icon className="size-5" />
                  </a>
                ) : null,
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {isOwnProfile ? (
                <>
                  <Button className="h-10" onClick={() => setShowSettings(true)}>
                    <Settings /> Editar perfil
                  </Button>
                  <Button className="h-10" variant="outline" onClick={shareProfile}>
                    <Share2 /> Copiar enlace
                  </Button>
                </>
              ) : (
                <>
                  <Button className="h-10" disabled={sending || relation === "friends" || relation === "sent"} onClick={addFriend}>
                    <UserPlus />
                    {{ friends: "Amigos", sent: "Solicitud enviada", received: "Responder solicitud", none: "Añadir amigo" }[relation]}
                  </Button>
                  {relation === "friends" && (
                    <Button className="h-10" variant="outline" onClick={() => navigate("/social", { state: { chatWith: id } })}>
                      <MessageSquare /> Enviar mensaje
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </header>

        {profile.restricted ? (
          <div className="mt-10 flex flex-col items-center gap-2 border-t py-10 text-center">
            <Lock className="size-8 text-muted-foreground" aria-hidden="true" />
            <h2 className="text-xl font-bold">Este perfil es privado</h2>
            <p className="text-sm text-muted-foreground">Añade a {profile.name} como amigo para ver su diario de cine.</p>
          </div>
        ) : (
          <>
            <dl className="mt-6 grid grid-cols-3 gap-4 border-y py-4 sm:flex sm:gap-12">
              {numbers.map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="font-display text-3xl font-extrabold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            {isOwnProfile && (
              <Button asChild variant="link" className="mt-2 h-10 px-0">
                <Link to="/stats">Ver estadísticas y logros</Link>
              </Button>
            )}

            <Section
              title="Favoritas"
              action={
                isOwnProfile && (
                  <Button variant="ghost" className="h-10" onClick={() => setShowPicker(true)}>
                    <Pencil /> Editar favoritas
                  </Button>
                )
              }
            >
              {!isOwnProfile && favorites.length === 0 ? (
                <Empty>Todavía no eligió favoritas.</Empty>
              ) : (
                <ul className="grid max-w-2xl grid-cols-4 gap-2 sm:gap-4">
                  {favorites.map((f) => (
                    <li key={f.id}>
                      <PosterLink to={mediaPath(f.type, f.id)} title={f.title} poster={f.poster} />
                    </li>
                  ))}
                  {isOwnProfile &&
                    Array.from({ length: MAX_FAVORITES - favorites.length }, (_, i) => (
                      <li key={i}>
                        <button type="button" onClick={() => setShowPicker(true)} aria-label="Añadir favorita" className="flex aspect-2/3 w-full items-center justify-center rounded-lg border border-dashed text-muted-foreground hover:border-primary hover:text-primary">
                          <Plus className="size-6" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </Section>

            <Section title="Vistas hace poco">
              {recent.length > 0 ? (
                <ul className={POSTER_GRID}>
                  {recent.slice(0, 6).map((m) => (
                    <li key={`${m.id}-${m.watchedAt}`}>
                      <PosterLink to={mediaPath(m.type, m.id)} title={m.title} poster={m.poster} />
                    </li>
                  ))}
                </ul>
              ) : isOwnProfile ? (
                <Empty to="/home" cta="Explorar películas">Marca una película como vista y aparecerá aquí.</Empty>
              ) : (
                <Empty>Sin actividad reciente.</Empty>
              )}
            </Section>

            <Section
              title="Reseñas"
              action={
                reviews.length > 6 && (
                  <Button variant="ghost" className="h-10" onClick={() => setAllReviews((v) => !v)}>
                    {allReviews ? "Ver menos" : `Ver las ${reviews.length}`}
                  </Button>
                )
              }
            >
              {reviews.length > 0 ? (
                <ul className="grid gap-6 md:grid-cols-2">
                  {(allReviews ? reviews : reviews.slice(0, 6)).map((r) => (
                    <li key={r.mediaId} className="flex gap-4">
                      <Link to={mediaPath(r.mediaType, r.mediaId)} aria-label={r.title} tabIndex={-1} className="group w-20 shrink-0 self-start">
                        <PosterImage src={r.poster} title={r.title} />
                      </Link>
                      <div className="min-w-0">
                        <h3 className="font-bold leading-snug break-words">
                          <Link to={mediaPath(r.mediaType, r.mediaId)} className="hover:text-primary">{r.title}</Link>
                        </h3>
                        <p className="flex items-center gap-1 text-sm font-semibold">
                          <Star className="size-4 fill-highlight text-highlight" aria-hidden="true" />
                          {r.rating}/10
                        </p>
                        {r.comment && <p className="mt-1 line-clamp-4 text-sm text-muted-foreground break-words">{r.comment}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : isOwnProfile ? (
                <Empty to="/home" cta="Elegir una película">Abre una película que hayas visto y escribe tu primera reseña.</Empty>
              ) : (
                <Empty>Todavía no escribió reseñas.</Empty>
              )}
            </Section>

            <Section title="Listas">
              {lists.length > 0 ? (
                <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {lists.map((list) => (
                    <li key={list._id}>
                      <Link to={`/social/list/${list._id}`} className="group block rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
                        <div className="grid grid-cols-4 gap-1">
                          {Array.from({ length: 4 }, (_, i) => (
                            <PosterImage key={i} src={list.posters?.[i]} title="" />
                          ))}
                        </div>
                        <h3 className="mt-2 line-clamp-1 font-bold">{list.title}</h3>
                        <p className="text-xs text-muted-foreground">{list.itemsCount === 1 ? "1 título" : `${list.itemsCount} títulos`}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : isOwnProfile ? (
                <Empty to="/social?tab=lists" cta="Crear una lista">Reúne tus películas por tema en una lista.</Empty>
              ) : (
                <Empty>Todavía no tiene listas.</Empty>
              )}
            </Section>

            {isOwnProfile && status && (
              <Section title="Pendientes">
                {watchLater.length > 0 ? (
                  <ul className={POSTER_GRID}>
                    {watchLater.slice(0, 6).map((m) => (
                      <li key={m.id || m.movieId}>
                        <PosterLink to={mediaPath("movie", m.id || m.movieId)} title={m.title} poster={m.poster} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty to="/home" cta="Buscar qué ver">Guarda películas con el botón del reloj para verlas después.</Empty>
                )}
              </Section>
            )}
          </>
        )}
      </main>

      {isOwnProfile && currentUser && (
        <>
          <ModalSettings open={showSettings} setOpen={setShowSettings} user={currentUser} setUser={setUser} />
          <FavoritesPicker open={showPicker} onOpenChange={setShowPicker} favorites={favorites} />
        </>
      )}
    </div>
  );
}
