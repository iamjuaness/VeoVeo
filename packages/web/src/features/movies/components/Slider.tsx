import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../../../shared/components/ui/button";
import { genreLabel } from "../../../shared/lib/genres";
import { useSwipe } from "../../../shared/lib/useSwipe";

interface Slide {
  id: string;
  title: string;
  poster?: string;
  backdrop?: string;
  description?: string;
  year?: number;
  endYear?: number | null;
  rating: number;
  genres: string[];
}

/** Featured titles: one calm slide at a time. Films and series. */
export function Slider({ items, basePath }: { items: Slide[]; basePath: "/movie" | "/series" }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = items.length;
  const step = (delta: number) => setIndex((i) => (i + delta + count) % count);
  const swipe = useSwipe(() => step(-1), () => step(1));

  useEffect(() => {
    if (paused || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), 7000);
    return () => clearInterval(timer);
  }, [paused, count, index]);

  if (count === 0) return null;
  // The list can shrink between renders
  const item = items[index % count];
  const image = item.poster || item.backdrop || "/placeholder.svg";
  const to = `${basePath}/${item.id}`;
  const meta = [
    item.year ? `${item.year}${item.endYear ? `–${item.endYear}` : ""}` : "",
    item.genres?.[0] && genreLabel(item.genres[0]),
  ].filter(Boolean).join(" · ");

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Destacados"
      className="relative overflow-hidden rounded-xl bg-black text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <img src={image} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl" />
      <div className="absolute inset-0 bg-black/70" />

      <div className="relative flex h-60 items-center gap-4 px-4 pt-4 sm:h-80 sm:gap-8 sm:px-8 sm:pt-6" {...swipe}>
        <Link to={to} tabIndex={-1} aria-hidden="true" className="h-full shrink-0">
          <img src={image} alt="" className="aspect-2/3 h-full rounded-lg object-cover" />
        </Link>
        <div className="min-w-0">
          <p className="mb-2 flex flex-wrap items-center gap-2 text-sm text-white/80">
            <span className="flex items-center gap-1 font-semibold text-white">
              <Star className="h-4 w-4 fill-highlight text-highlight" aria-hidden="true" />
              {item.rating.toFixed(1)}
            </span>
            {meta}
          </p>
          <h2 className="line-clamp-3 text-xl font-extrabold leading-tight sm:text-4xl">{item.title}</h2>
          <p className="mt-2 hidden max-w-xl text-white/80 sm:line-clamp-3">{item.description}</p>
          <Button asChild className="mt-4">
            <Link to={to}>Ver detalles</Link>
          </Button>
        </div>
      </div>

      {count > 1 && (
        <div className="relative flex items-center justify-center gap-1 py-1">
          <Button variant="ghost" size="icon" className="h-10 w-10 text-white hover:bg-white/15 hover:text-white dark:hover:bg-white/15" onClick={() => step(-1)} aria-label="Anterior">
            <ChevronLeft aria-hidden="true" />
          </Button>
          {items.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Destacado ${i + 1}: ${s.title}`}
              aria-current={i === index % count}
              className="flex h-10 w-7 items-center justify-center"
            >
              <span className={`h-1.5 rounded-full ${i === index % count ? "w-5 bg-white" : "w-1.5 bg-white/50"}`} />
            </button>
          ))}
          <Button variant="ghost" size="icon" className="h-10 w-10 text-white hover:bg-white/15 hover:text-white dark:hover:bg-white/15" onClick={() => step(1)} aria-label="Siguiente">
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      )}
    </section>
  );
}
