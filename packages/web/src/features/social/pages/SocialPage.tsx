import React, { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useSocial } from "../context/SocialContext";
import { Button } from "../../../shared/components/ui/button";
import { Input } from "../../../shared/components/ui/input";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "../../../shared/components/ui/avatar";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../../../shared/components/ui/tabs";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../shared/components/ui/dialog";
import {
  Loader2,
  MessageSquare,
  Search,
  Send,
  Instagram,
  Twitter,
  Facebook,
  Trash2,
  Eraser,
  Link2,
} from "lucide-react";
import { Link, Navigate, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "../../auth/hooks/useAuth";
import { AppHeader } from "../../../shared/components/layout/AppHeader";
import { UserCardSkeleton } from "../components/UserCardSkeleton";
import { RecommendationSkeleton } from "../components/RecommendationSkeleton";
import { UserLists } from "../components/lists/UserLists";
import { ActivityItem } from "../components/FriendActivity";
import { getFriendActivity } from "../services/social";
import { avatarUrl } from "../avatar";

const initials = (name?: string) => (name || "U").substring(0, 2).toUpperCase();
const SOCIAL_ICONS = [
  ["instagram", Instagram, "https://instagram.com/"],
  ["twitter", Twitter, "https://twitter.com/"],
  ["facebook", Facebook, "https://facebook.com/"],
] as const;

function Person({ id, name, avatar, sub }: { id?: string; name?: string; avatar?: string; sub?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <Avatar className="size-12 shrink-0">
        <AvatarImage src={avatarUrl(avatar)} alt="" />
        <AvatarFallback>{initials(name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <Link to={`/profile/${id}`} className="flex min-h-10 items-center rounded-lg font-semibold hover:underline">
          <span className="truncate">{name}</span>
        </Link>
        {sub}
      </div>
    </div>
  );
}

function Empty({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="col-span-full flex flex-col items-center gap-4 rounded-xl border border-dashed px-4 py-12 text-center">
      <p className="text-muted-foreground">{children}</p>
      {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}

const TAB_IDS = ["activity", "friends", "recommendations", "lists"];
// Links from older versions of this page
const OLD_TABS: Record<string, string> = { sent_requests: "friends" };

export default function SocialPage() {
  const {
    friends,
    requests,
    sentRequests,
    recommendations,
    messages,
    sendRequest,
    acceptRequest,
    rejectRequest,
    removeFriend,
    sendMessage,
    getMessages,
    deleteChat,
    search,
    loading,
  } = useSocial();
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Tab lives in the URL so "back" from a list (or any detail) returns to the same tab
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab") || "";
  const activeTab = OLD_TABS[tabParam] ?? (TAB_IDS.includes(tabParam) ? tabParam : "activity");

  const userId: string = currentUser?.id || (currentUser as any)?._id;
  const searchRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);
  const people = useQuery({
    queryKey: ["people", userId, term],
    queryFn: () => search(term),
    enabled: term.length >= 2,
  });
  // The friend count in the key reloads the feed after an accept or a removal
  const activity = useQuery({
    queryKey: ["friend-activity", userId, friends.length],
    queryFn: () => getFriendActivity(),
    enabled: !!userId,
  });

  const [activeChat, setActiveChat] = useState<any>(null);
  const [newMessage, setNewMessage] = useState("");
  const [individualLoading, setIndividualLoading] = useState<
    Record<string, boolean>
  >({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeChatId = activeChat ? String(activeChat._id || activeChat.id) : null;
  // The socket appends every incoming message: show only the open conversation
  const chatMessages = messages.filter(
    (m) => String(m.from) === activeChatId || String(m.to) === activeChatId
  );

  useEffect(() => {
    if (messages.length > 0) {
      scrollRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const setProcessing = (id: string, processing: boolean) => {
    setIndividualLoading((prev) => ({ ...prev, [id]: processing }));
  };

  const run = async (id: string, action: (id: string) => Promise<unknown>) => {
    setProcessing(id, true);
    try {
      await action(id);
    } catch (error) {
      console.error("Social action error:", error);
      toast.error("No pudimos completar la acción. Intenta de nuevo.");
    } finally {
      setProcessing(id, false);
    }
  };

  const openChat = (friend: any) => {
    setActiveChat(friend);
    getMessages(friend._id || friend.id);
  };

  // Profile "Mensaje" button navigates here with the friend id
  useEffect(() => {
    const target = (location.state as any)?.chatWith;
    if (!target) return;
    const friend = friends.find((f) => f && (f._id === target || f.id === target));
    if (friend) {
      openChat(friend);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [friends, location.state]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeChat) return;
    // keep the text when the send fails
    if (await sendMessage(activeChat._id || activeChat.id, newMessage)) setNewMessage("");
  };

  const pendingIn = requests.filter((r) => r && r.status === "pending");
  const pendingOut = sentRequests.filter((r) => r && r.status === "pending");
  const myFriends = friends.filter(Boolean);
  const TABS: [string, string, number?][] = [
    ["activity", "Actividad"],
    ["friends", "Amigos", myFriends.length],
    ["recommendations", "Recomendaciones", recommendations.length],
    ["lists", "Listas"],
  ];
  const idOf = (x: any): string => x?._id || x?.id || x;

  // "My reviews" moved to the profile page
  if (tabParam === "reviews") return <Navigate to="/profile" replace />;

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/profile/${userId}`);
      toast.success("Copiamos el enlace de tu perfil");
    } catch {
      toast.error("No pudimos copiar el enlace");
    }
  };

  const findPeople = (
    <>
      <Button onClick={() => searchRef.current?.focus()}>
        <Search /> Buscar personas
      </Button>
      <Button variant="outline" onClick={copyInvite}>
        <Link2 /> Copiar enlace de mi perfil
      </Button>
    </>
  );
  const toCatalog = (
    <Button variant="outline" asChild>
      <Link to="/home">Ir al catálogo</Link>
    </Button>
  );

  const requestButtons = (id: string) => (
    <>
      <Button disabled={individualLoading[id]} onClick={() => run(id, acceptRequest)}>
        {individualLoading[id] && <Loader2 className="animate-spin" />}
        Aceptar
      </Button>
      <Button variant="outline" disabled={individualLoading[id]} onClick={() => run(id, rejectRequest)}>
        Rechazar
      </Button>
    </>
  );

  const searchAction = (result: any) => {
    const id = idOf(result);
    if (myFriends.some((f) => idOf(f) === id))
      return <span className="text-sm font-semibold text-muted-foreground">Ya son amigos</span>;
    if (pendingOut.some((r) => idOf(r.to) === id))
      return <Button variant="secondary" disabled>Pendiente</Button>;
    const received = pendingIn.find((r) => idOf(r.from) === id);
    if (received) return requestButtons(idOf(received));
    return (
      <Button disabled={individualLoading[id]} onClick={() => run(id, sendRequest)}>
        {individualLoading[id] && <Loader2 className="animate-spin" />}
        Añadir
      </Button>
    );
  };

  const friendRow = (friend: any, compact = false) => {
    const id = idOf(friend);
    return (
      <div key={id} className="flex items-center gap-2 border-b py-3">
        <Person
          id={id}
          name={friend.name}
          avatar={friend.selectedAvatar}
          sub={
            !compact && (
              <div className="flex">
                {SOCIAL_ICONS.map(([key, Icon, base]) =>
                  friend.socialLinks?.[key] ? (
                    <a key={key} href={base + friend.socialLinks[key]} target="_blank" rel="noopener noreferrer" aria-label={`${key} de ${friend.name}`} className="flex size-10 items-center justify-center text-muted-foreground hover:text-primary">
                      <Icon className="size-4" />
                    </a>
                  ) : null,
                )}
              </div>
            )
          }
        />
        <Button variant="secondary" className="size-10 p-0" aria-label={`Chat con ${friend.name}`} onClick={() => openChat(friend)}>
          <MessageSquare />
        </Button>
        {!compact && (
          <Button
            variant="ghost"
            className="size-10 p-0 text-muted-foreground hover:text-destructive"
            aria-label={`Eliminar a ${friend.name}`}
            disabled={individualLoading[id]}
            onClick={() => {
              if (confirm(`¿Eliminar a ${friend.name} de tus amigos?`)) run(id, removeFriend);
            }}
          >
            <Trash2 />
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main className="container mx-auto flex flex-col gap-6 px-4 pt-24 pb-28 lg:pb-8">
        <h1 className="text-3xl font-extrabold">Social</h1>

        <section aria-label="Buscar personas" className="max-w-2xl">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              ref={searchRef}
              type="search"
              autoFocus={tabParam === "search"}
              aria-label="Buscar personas por nombre o correo"
              placeholder="Buscar personas por nombre o correo"
              className="h-11 pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          {searchQuery.trim().length >= 2 && (
            <div aria-live="polite">
              {term !== searchQuery.trim() || people.isLoading ? (
                <UserCardSkeleton />
              ) : people.isError ? (
                <p className="py-3 text-sm text-muted-foreground">No pudimos buscar. Intenta de nuevo.</p>
              ) : !people.data?.length ? (
                <div className="flex flex-wrap items-center gap-2 py-3">
                  <p className="text-sm text-muted-foreground">Nadie coincide con “{term}”. Invita a esa persona:</p>
                  <Button variant="outline" onClick={copyInvite}>
                    <Link2 /> Copiar enlace de mi perfil
                  </Button>
                </div>
              ) : (
                people.data.filter(Boolean).map((result: any) => (
                  <div key={idOf(result)} className="flex flex-wrap items-center gap-2 border-b py-3">
                    <Person
                      id={idOf(result)}
                      name={result.name}
                      avatar={result.selectedAvatar}
                      sub={<p className="truncate text-xs text-muted-foreground">{result.email}</p>}
                    />
                    {searchAction(result)}
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {pendingIn.length > 0 && (
          <section className="max-w-2xl">
            <h2 className="text-xl font-bold">Solicitudes de amistad</h2>
            {pendingIn.map((req) => {
              const from = req.from as any;
              return (
                <div key={idOf(req)} className="flex flex-wrap items-center gap-2 border-b py-3">
                  <Person id={idOf(from)} name={from?.name} avatar={from?.selectedAvatar} />
                  {requestButtons(idOf(req))}
                </div>
              );
            })}
          </section>
        )}

        <Tabs value={activeTab} onValueChange={(tab) => setSearchParams({ tab }, { replace: true })}>
          {/* wraps instead of scrolling: every tab stays visible on narrow screens */}
          <TabsList className="mb-4 h-auto w-full flex-wrap justify-start gap-1 rounded-none border-b bg-transparent p-0 pb-2">
            {TABS.map(([value, label, count]) => (
              <TabsTrigger
                key={value}
                value={value}
                className="h-10 flex-none rounded-lg px-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground dark:data-[state=active]:bg-primary dark:data-[state=active]:text-primary-foreground"
              >
                {label}
                {!!count && <span className="text-xs tabular-nums opacity-80">{count}</span>}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="activity" className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div>
              {activity.isLoading || (loading && myFriends.length === 0) ? (
                Array.from({ length: 3 }).map((_, i) => <RecommendationSkeleton key={i} />)
              ) : activity.isError ? (
                <Empty actions={<Button onClick={() => activity.refetch()}>Reintentar</Button>}>
                  No pudimos cargar la actividad.
                </Empty>
              ) : activity.data?.length ? (
                activity.data.map((entry) => (
                  <ActivityItem key={`${entry.user._id}-${entry.mediaType}-${entry.mediaId}`} entry={entry} />
                ))
              ) : myFriends.length === 0 ? (
                <Empty actions={<>{findPeople}{toCatalog}</>}>
                  Aquí verás las reseñas de tus amigos. Busca personas o invítalas.
                </Empty>
              ) : (
                <Empty actions={toCatalog}>
                  Tus amigos aún no tienen reseñas. Escribe la primera desde el catálogo.
                </Empty>
              )}
            </div>
            {myFriends.length > 0 && (
              <aside className="hidden lg:block">
                <h2 className="text-xl font-bold">Tus amigos</h2>
                {myFriends.map((f) => friendRow(f, true))}
              </aside>
            )}
          </TabsContent>

          <TabsContent value="friends" className="space-y-6">
            <div className="grid grid-cols-1 gap-x-6 md:grid-cols-2">
              {loading && myFriends.length === 0 ? (
                Array.from({ length: 4 }).map((_, i) => <UserCardSkeleton key={i} />)
              ) : myFriends.length === 0 ? (
                <Empty actions={findPeople}>Aún no tienes amigos.</Empty>
              ) : (
                myFriends.map((f) => friendRow(f))
              )}
            </div>
            {pendingOut.length > 0 && (
              <section className="max-w-2xl">
                <h2 className="text-xl font-bold">Solicitudes enviadas</h2>
                {pendingOut.map((req) => {
                  const to = req.to as any;
                  return (
                    <div key={idOf(req)} className="flex items-center gap-2 border-b py-3">
                      <Person id={idOf(to)} name={to?.name} avatar={to?.selectedAvatar} />
                      <span className="text-sm text-muted-foreground">Pendiente</span>
                    </div>
                  );
                })}
              </section>
            )}
          </TabsContent>

          <TabsContent value="recommendations">
            <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
              {loading && recommendations.length === 0 ? (
                Array.from({ length: 4 }).map((_, i) => <RecommendationSkeleton key={i} />)
              ) : recommendations.length === 0 ? (
                <Empty actions={myFriends.length === 0 ? findPeople : toCatalog}>
                  {myFriends.length === 0
                    ? "Añade amigos para recibir recomendaciones."
                    : "Sin recomendaciones todavía. Recomienda un título para empezar."}
                </Empty>
              ) : (
                recommendations.map((rec) => {
                  if (!rec || !rec.from) return null;
                  const to = `/${rec.mediaType}/${rec.mediaId}`;
                  return (
                    <article key={idOf(rec)} className="flex gap-4 border-b py-4">
                      <Link to={to} tabIndex={-1} aria-hidden="true" className="w-20 shrink-0 self-start">
                        <img src={rec.mediaPoster || "/placeholder.svg"} alt="" loading="lazy" decoding="async" className="aspect-2/3 w-full rounded-lg border bg-muted object-cover hover:border-primary" />
                      </Link>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs text-muted-foreground">
                          <Link to={`/profile/${idOf(rec.from)}`} className="inline-flex min-h-10 items-center font-semibold hover:underline">
                            {rec.from.name}
                          </Link>{" "}
                          · {rec.mediaType === "movie" ? "Película" : "Serie"} ·{" "}
                          {new Date(rec.createdAt).toLocaleDateString("es-ES")}
                        </p>
                        <h2 className="line-clamp-2 text-lg font-bold [overflow-wrap:anywhere]">
                          <Link to={to} className="hover:underline">{rec.mediaTitle || "Ver título"}</Link>
                        </h2>
                        {rec.message && (
                          <p className="line-clamp-4 text-sm text-muted-foreground [overflow-wrap:anywhere]">“{rec.message}”</p>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </TabsContent>

          <TabsContent value="lists">
            <UserLists />
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={!!activeChat} onOpenChange={() => setActiveChat(null)}>
        <DialogContent className="flex h-[min(600px,88dvh)] max-w-[calc(100vw-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
          <DialogHeader className="flex-row items-center gap-2 border-b p-3 pr-14">
            <Avatar className="size-10 shrink-0">
              <AvatarImage src={avatarUrl(activeChat?.selectedAvatar)} alt="" />
              <AvatarFallback>{initials(activeChat?.name)}</AvatarFallback>
            </Avatar>
            <DialogTitle className="min-w-0 flex-1 truncate">{activeChat?.name}</DialogTitle>
            <DialogDescription className="sr-only">Conversación</DialogDescription>
            <Button
              variant="ghost"
              className="size-10 p-0 text-muted-foreground hover:text-destructive"
              aria-label="Borrar historial"
              onClick={() => {
                if (confirm("¿Estás seguro de borrar todo el historial?")) {
                  deleteChat(activeChat._id || activeChat.id);
                }
              }}
            >
              <Eraser />
            </Button>
          </DialogHeader>

          <div className="flex-1 space-y-3 overflow-y-auto overflow-x-hidden p-4">
            {chatMessages.length === 0 ? (
              <p className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">
                Escribe el primer mensaje.
              </p>
            ) : (
              chatMessages.map((m, i) => {
                const isMe = m.from === currentUser?.id || m.from === (currentUser as any)?._id;
                return (
                  <div key={i} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[80%] rounded-xl p-3 text-sm [overflow-wrap:anywhere] ${isMe ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                      {m.content}
                      <p className={`mt-1 text-xs opacity-80 ${isMe ? "text-right" : ""}`}>
                        {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={scrollRef} />
          </div>

          <form onSubmit={handleSendMessage} className="flex gap-2 border-t p-3">
            <Input aria-label="Mensaje" placeholder="Escribe un mensaje..." value={newMessage} onChange={(e) => setNewMessage(e.target.value)} />
            <Button type="submit" className="size-10 shrink-0 p-0" aria-label="Enviar">
              <Send />
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
