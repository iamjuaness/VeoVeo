import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../../shared/components/ui/button";
import { Bell, UserPlus, Film, Tv, MessageSquare } from "lucide-react";
import { useAuth } from "../../auth/hooks/useAuth";
import { useSocial } from "../context/SocialContext";
import {
  getSocialData,
  respondToRequest,
  markNotificationsAsRead,
} from "../services/social";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "../../../shared/components/ui/avatar";
import { predefinedAvatars } from "../../../shared/components/common/PredefinedAvatars";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { Badge } from "../../../shared/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../../shared/components/ui/popover";
import { ScrollArea } from "../../../shared/components/ui/scroll-area";

export function NotificationCenter() {
  const { accessToken, user } = useAuth();
  const { refreshSocialData } = useSocial();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const fetchNotifications = async () => {
    if (!accessToken) return;
    try {
      const data = await getSocialData();

      // Combine requests and recommendations
      const combined: any[] = [
        ...data.requests.map((r: any) => ({ ...r, type: "request" })),
        ...data.recommendations.map((r: any) => ({
          ...r,
          type: "recommendation",
        })),
      ];

      if (data.unreadMessagesCount > 0) {
        combined.push({
          _id: "unread-msgs",
          type: "messages",
          count: data.unreadMessagesCount,
          createdAt: new Date().toISOString(),
          isRead: false,
        });
      }

      combined.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      setNotifications(combined);
      setUnreadCount(combined.filter((n) => !n.isRead).length);
    } catch (error) {
      console.error("Error fetching notifications:", error);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000); // Check every 30s
    return () => clearInterval(interval);
  }, [accessToken]);

  const handleOpenChange = async (next: boolean) => {
    setOpen(next);
    if (next && unreadCount > 0) {
      try {
        await markNotificationsAsRead();
        setUnreadCount(0);
        // We don't necessarily want to mark as read immediately if they just view the popover
        // but the backend implementation usually marks all as read when queried or via this call.
      } catch (error) {
        console.error("Error marking read:", error);
      }
    }
  };

  const handleRespond = async (requestId: string, action: "accepted" | "rejected") => {
    if (!accessToken) return;
    try {
      await respondToRequest(requestId, action);
      fetchNotifications();
      refreshSocialData();
    } catch (error) {
      console.error("Error responding to request:", error);
    }
  };

  if (!user) return null;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-10 w-10 rounded-lg"
          aria-label={unreadCount > 0 ? `Notificaciones, ${unreadCount} sin leer` : "Notificaciones"}
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {unreadCount > 0 && (
            <Badge 
              className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 rounded-full bg-primary text-primary-foreground text-xs border-2 border-background"
              aria-hidden="true"
            >
              {unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-80 max-w-[calc(100vw-1rem)] p-0 overflow-hidden bg-popover border shadow-lg"
        align="end"
      >
        <div className="p-4 border-b text-left">
          <h3 className="font-bold text-sm">Notificaciones</h3>
        </div>

        <ScrollArea className="h-[min(400px,60dvh)]">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="bg-muted/50 p-3 rounded-full mb-3">
                <Bell className="w-6 h-6 text-muted-foreground/50" />
              </div>
              <p className="text-sm text-muted-foreground">
                No tienes notificaciones
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/50">
              {notifications.map((notif, idx) => {
                const isRequest = notif.type === "request";
                const isMessages = notif.type === "messages";
                const actor = isMessages ? null : notif.from;
                const actorAvatar = actor
                  ? predefinedAvatars.find((a) => a.id === actor.selectedAvatar) ||
                    predefinedAvatars[0]
                  : null;

                return (
                  <div
                    key={notif._id || idx}
                    className={`p-4 transition-colors hover:bg-primary/5 ${
                      !notif.isRead ? "bg-primary/5" : ""
                    }`}
                  >
                    <div className="flex gap-3">
                      <Avatar className="h-9 w-9 border border-border/50">
                        {isMessages ? (
                          <AvatarFallback className="bg-muted">
                            <MessageSquare className="w-4 h-4" />
                          </AvatarFallback>
                        ) : (
                          <>
                            <AvatarImage src={actorAvatar?.url} alt="" />
                            <AvatarFallback>
                              {actor?.name?.substring(0, 2).toUpperCase() || "U"}
                            </AvatarFallback>
                          </>
                        )}
                      </Avatar>

                      <div className="min-w-0 flex-1 space-y-1 text-left">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold leading-none">
                            {isMessages ? "Mensajes" : actor?.name}
                          </p>
                          <span className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(notif.createdAt), {
                              addSuffix: true,
                              locale: es,
                            })}
                          </span>
                        </div>

                        {isRequest ? (
                          <>
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <UserPlus className="w-3 h-3 text-primary" /> te
                              envió una solicitud de amistad
                            </p>
                            {notif.status === "pending" ? (
                              <div className="flex gap-2 mt-2">
                                <Button
                                  size="sm"
                                  className="h-10"
                                  onClick={() =>
                                    handleRespond(notif._id, "accepted")
                                  }
                                >
                                  Aceptar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-10"
                                  onClick={() =>
                                    handleRespond(notif._id, "rejected")
                                  }
                                >
                                  Rechazar
                                </Button>
                              </div>
                            ) : (
                              <Badge
                                variant="secondary"
                                className="mt-1 text-xs capitalize"
                              >
                                {notif.status === "accepted"
                                  ? "Aceptada"
                                  : "Rechazada"}
                              </Badge>
                            )}
                          </>
                        ) : isMessages ? (
                          <>
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              Tienes{" "}
                              <span className="font-bold text-foreground">
                                {notif.count}
                              </span>{" "}
                              mensajes nuevos
                            </p>
                            <Button
                              variant="link"
                              size="sm"
                              className="p-0 h-10 text-xs"
                              onClick={() => {
                                setOpen(false);
                                navigate("/social?tab=friends");
                              }}
                            >
                              Ver chat
                            </Button>
                          </>
                        ) : (
                          <>
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              {notif.mediaType === "movie" ? (
                                <Film className="w-3 h-3" />
                              ) : (
                                <Tv className="w-3 h-3" />
                              )}
                              te recomendó{" "}
                              <span className="font-medium text-foreground">
                                {notif.mediaTitle}
                              </span>
                            </p>
                            {notif.message && (
                              <p className="text-xs bg-muted/50 p-2 rounded-lg text-muted-foreground mt-1">
                                "{notif.message}"
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>

        {notifications.length > 0 && (
          <div className="p-2 bg-muted/30 border-t border-border/50">
            <Button
              variant="ghost"
              className="w-full h-10 text-muted-foreground"
              onClick={() => {
                setOpen(false);
                navigate("/social");
              }}
            >
              Ver todo en Social
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
