import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { genreLabel } from "../../../shared/lib/genres";

interface Props {
  to: string;
  title: string;
  poster?: string;
  year?: number;
  endYear?: number | null;
  genres?: string[] | string;
  rating?: number;
  /** Status badges over the poster */
  badges?: ReactNode;
  /** Action buttons under the text */
  children: ReactNode;
}

/** Poster-first card for films and series. The poster and title are the link. */
export function PosterCard({ to, title, poster, year, endYear, genres, rating, badges, children }: Props) {
  const genre = Array.isArray(genres) ? genres[0] : genres;
  const years = year ? `${year}${endYear ? `–${endYear}` : ""}` : "";
  const meta = [years, genre && genreLabel(genre)].filter(Boolean).join(" · ");

  return (
    <article className="flex h-full w-full min-w-0 flex-col gap-2">
      <Link to={to} className="group block rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
        <div className="relative aspect-2/3 w-full overflow-hidden rounded-lg border bg-muted transition-colors group-hover:border-primary">
          <img
            src={poster?.trim() ? poster : "/placeholder.svg"}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
          <div className="absolute left-2 top-2 flex flex-col items-start gap-1">{badges}</div>
          {!!rating && (
            <span className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-semibold text-white">
              <Star className="h-3 w-3 fill-highlight text-highlight" aria-hidden="true" />
              {rating.toFixed(1)}
            </span>
          )}
        </div>
        <h3 className="mt-2 line-clamp-1 text-base font-bold leading-snug" title={title}>
          {title}
        </h3>
        <p className="line-clamp-1 min-h-4 text-xs text-muted-foreground">{meta}</p>
      </Link>
      <div className="mt-auto flex items-center gap-1">{children}</div>
    </article>
  );
}
