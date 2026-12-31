import React from "react";
import type { CustomList } from "@veoveo/shared";
import { useNavigate } from "react-router-dom";
import { Heart, List as ListIcon, Share2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";

interface ListCardProps {
  list: CustomList;
  onLike?: (listId: string) => void;
  onShare?: (list: CustomList) => void;
  onClick?: (listId: string) => void;
  isOwner?: boolean;
}

export const ListCard: React.FC<ListCardProps> = ({
  list,
  onLike,
  onShare,
  onClick,
  isOwner,
}) => {
  const itemsCount = list.items.length;
  const likesCount = list.likes.length;
  const navigate = useNavigate();

  const handleCardClick = () => {
    if (onClick) {
      onClick(list._id || list.id || "");
    } else {
      navigate(`/social/list/${list._id || list.id}`);
    }
  };

  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4 hover:border-primary">
      <button type="button" onClick={handleCardClick} className="flex gap-3 text-left">
        <div className="flex h-24 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
          {list.items[0]?.mediaPoster ? (
            <img src={list.items[0].mediaPoster} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
          ) : (
            <ListIcon className="size-5 text-muted-foreground" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0">
          <h3 className="line-clamp-2 font-bold break-words">{list.title}</h3>
          <p className="line-clamp-2 text-sm text-muted-foreground">{list.description || "Sin descripción"}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {itemsCount} {itemsCount === 1 ? "título" : "títulos"}
            {isOwner ? ` · ${list.isPublic ? "Pública" : "Privada"}` : list.userName ? ` · ${list.userName}` : ""}
          </p>
        </div>
      </button>
      <div className="mt-auto flex items-center justify-between border-t pt-2">
        <span className="text-xs text-muted-foreground">
          {formatDistanceToNow(new Date(list.updatedAt), { addSuffix: true, locale: es })}
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label={`Me gusta: ${list.title} (${likesCount})`}
            className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg text-sm font-semibold text-muted-foreground hover:bg-accent"
            onClick={() => onLike?.(list._id || list.id || "")}
          >
            <Heart className="size-4" /> {likesCount}
          </button>
          <button
            type="button"
            aria-label={`Compartir ${list.title}`}
            className="flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent"
            onClick={() => onShare?.(list)}
          >
            <Share2 className="size-4" />
          </button>
        </div>
      </div>
    </article>
  );
};
