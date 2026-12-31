import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../../../shared/components/ui/dialog";
import { Button } from "../../../shared/components/ui/button";
import { Input } from "../../../shared/components/ui/input";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "../../../shared/components/ui/avatar";
import { avatarUrl } from "../avatar";
import { useSocial } from "../context/SocialContext";
import { Search, Send, CheckCircle2 } from "lucide-react";
import { Textarea } from "../../../shared/components/ui/textarea";

interface RecommendModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mediaId: string;
  mediaType: "movie" | "series";
  mediaTitle: string;
  mediaPoster: string;
}

export function RecommendModal({
  open,
  onOpenChange,
  mediaId,
  mediaType,
  mediaTitle,
  mediaPoster,
}: RecommendModalProps) {
  const { friends, recommend } = useSocial();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFriend, setSelectedFriend] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const filteredFriends = friends.filter((f) =>
    f?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleRecommend = async () => {
    if (!selectedFriend) return;
    setSending(true);
    try {
      await recommend({
        toId: selectedFriend._id || selectedFriend.id,
        mediaId,
        mediaType,
        mediaTitle,
        mediaPoster,
        message,
      });
      setSent(true);
      setTimeout(() => {
        onOpenChange(false);
        setSent(false);
        setSelectedFriend(null);
        setMessage("");
      }, 2000);
    } catch (error) {
      console.error("Error recommending:", error);
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md text-left">
        <DialogHeader>
          <DialogTitle>
            Recomendar
          </DialogTitle>
          <DialogDescription>
            Comparte{" "}
            <span className="font-semibold text-foreground">{mediaTitle}</span> con tus
            amigos.
          </DialogDescription>
        </DialogHeader>

        {sent ? (
          <div 
            className="py-12 flex flex-col items-center justify-center text-center space-y-4"
            aria-live="assertive"
            role="status"
          >
            <div aria-hidden="true">
              <CheckCircle2 className="size-12 text-primary" />
            </div>
            <div>
              <p className="text-xl font-bold">
                ¡Recomendación enviada!
              </p>
              <p className="text-sm text-muted-foreground">
                Tu amigo recibirá una notificación.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6 py-4">
            {!selectedFriend ? (
              <div className="space-y-4">
                <div className="relative group">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" aria-hidden="true" />
                  <Input
                    placeholder="Buscar amigo..."
                    className="pl-10"
                    value={searchQuery}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setSearchQuery(e.target.value)
                    }
                    aria-label="Buscar amigo para recomendar"
                  />
                </div>
                <div 
                  className="max-h-[250px] overflow-y-auto space-y-2 pr-2 scrollbar-hide"
                  role="list"
                  aria-label="Lista de amigos"
                >
                  {filteredFriends.length === 0 ? (
                    <p className="text-center py-8 text-sm text-muted-foreground">
                      No se encontraron amigos.
                    </p>
                  ) : (
                    filteredFriends.map((friend) => (
                      <button
                        key={friend._id || friend.id}
                        type="button"
                        className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-accent cursor-pointer transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/50"
                        onClick={() => setSelectedFriend(friend)}
                        role="listitem"
                        aria-label={`Seleccionar a ${friend.name}`}
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10 border border-primary/10">
                            <AvatarImage src={avatarUrl(friend.selectedAvatar)} alt="" />
                            <AvatarFallback className="font-bold text-primary">
                              {friend.name?.substring(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <p className="font-bold text-sm group-hover:text-primary transition-colors">
                            {friend.name}
                          </p>
                        </div>
                        <div className="text-muted-foreground group-hover:text-primary" aria-hidden="true">
                          <Send className="w-4 h-4" />
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-lg border p-3">
                  <Avatar className="h-12 w-12 border-2 border-primary/20" aria-hidden="true">
                    <AvatarImage src={avatarUrl(selectedFriend.selectedAvatar)} alt="" />
                    <AvatarFallback className="font-semibold">
                      {selectedFriend.name?.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <p className="text-xs text-muted-foreground mb-1">
                      Para
                    </p>
                    <p className="font-semibold leading-none">
                      {selectedFriend.name}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedFriend(null)}
                    className="h-10"
                    aria-label="Cambiar amigo seleccionado"
                  >
                    Cambiar
                  </Button>
                </div>

                <div className="space-y-2">
                  <label htmlFor="recommendation-message" className="text-sm font-semibold">
                    Mensaje (opcional)
                  </label>
                  <Textarea
                    id="recommendation-message"
                    placeholder="¿Por qué la recomiendas?"
                    className="resize-none h-24"
                    value={message}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                      setMessage(e.target.value)
                    }
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {!sent && (
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="order-2 sm:order-1"
            >
              Cancelar
            </Button>
            <Button
              disabled={!selectedFriend || sending}
              onClick={handleRecommend}
              className="order-1 sm:order-2"
            >
              {sending ? "Enviando..." : "Enviar recomendación"}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
