import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "../../../shared/components/ui/avatar";
import { useAuth } from "../../auth/hooks/useAuth";
import { getFriendActivity } from "../services/social";
import { RatingStars } from "./reviews/RatingStars";
import { avatarUrl } from "../avatar";
import type { ActivityEntry } from "../types";

/** One review of a friend. Without the title block on the page of that title. */
export function ActivityItem({ entry, showMedia = true }: { entry: ActivityEntry; showMedia?: boolean }) {
  const { user, mediaId, mediaType, title, poster, rating, comment, updatedAt } = entry;
  const to = `/${mediaType}/${mediaId}`;
  return (
    <article className="flex gap-4 border-b py-4">
      {showMedia && (
        // The title link below is the accessible one
        <Link to={to} tabIndex={-1} aria-hidden="true" className="w-20 shrink-0 self-start">
          <img
            src={poster || "/placeholder.svg"}
            alt=""
            loading="lazy"
            decoding="async"
            className="aspect-2/3 w-full rounded-lg border bg-muted object-cover hover:border-primary"
          />
        </Link>
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <Link to={`/profile/${user._id}`} className="flex min-h-10 w-fit max-w-full items-center gap-2 rounded-lg hover:underline">
          <Avatar className="size-8">
            <AvatarImage src={avatarUrl(user.selectedAvatar)} alt="" />
            <AvatarFallback>{user.name?.substring(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <span className="truncate text-sm font-semibold">{user.name}</span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {new Date(updatedAt).toLocaleDateString("es-ES")}
          </span>
        </Link>
        {showMedia && (
          <h3 className="text-lg font-bold [overflow-wrap:anywhere]">
            <Link to={to} className="hover:underline">{title}</Link>
          </h3>
        )}
        <RatingStars rating={rating} size={14} />
        {comment && (
          <p className="line-clamp-4 text-sm text-muted-foreground [overflow-wrap:anywhere]">“{comment}”</p>
        )}
      </div>
    </article>
  );
}

/** Detail pages: hidden for guests and when no friend reviewed the title. */
export function FriendsOpinions({ mediaId }: { mediaId: string }) {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["friend-activity", user?.id, mediaId],
    queryFn: () => getFriendActivity(mediaId),
    enabled: !!user,
  });
  if (!user || !data?.length) return null;
  return (
    <section className="max-w-2xl">
      <h2 className="text-xl font-bold">Lo que opinan tus amigos</h2>
      {data.map((entry) => (
        <ActivityItem key={entry.user._id} entry={entry} showMedia={false} />
      ))}
    </section>
  );
}
