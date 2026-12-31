import { useState } from "react";
import { Link } from "react-router-dom";
import type { MediaType } from "../../social/types";

export const mediaPath = (type: MediaType, id: string) => `/${type === "series" ? "series" : "movie"}/${id}`;

/** 2:3 poster. Shows the title when there is no image. */
export function PosterImage({ src, title }: { src?: string; title: string }) {
  const [failed, setFailed] = useState<string>();
  return (
    <div className="aspect-2/3 w-full overflow-hidden rounded-lg border bg-muted transition-colors group-hover:border-primary">
      {src && failed !== src ? (
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(src)} className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full items-center justify-center p-2 text-center text-xs text-muted-foreground">{title}</span>
      )}
    </div>
  );
}

export function PosterLink({ to, title, poster }: { to: string; title: string; poster?: string }) {
  return (
    <Link to={to} title={title} aria-label={title} className="group block rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
      <PosterImage src={poster} title={title} />
    </Link>
  );
}
