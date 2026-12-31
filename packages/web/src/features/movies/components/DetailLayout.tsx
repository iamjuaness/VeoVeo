import type { ReactNode } from "react";
import { ArrowLeft, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "../../../shared/components/ui/avatar";
import { Badge } from "../../../shared/components/ui/badge";
import { Button } from "../../../shared/components/ui/button";
import { genreLabel } from "../../../shared/lib/genres";

/** Pieces shared by the film and series detail pages. */

export function DetailHero({
  title,
  originalTitle,
  poster,
  meta,
  genres,
  rating,
  votes,
  badges,
  plot,
  onBack,
  children,
}: {
  title: string;
  originalTitle?: string;
  poster?: string;
  meta: (string | number | undefined | false)[];
  genres?: string[];
  rating?: number;
  votes?: number;
  badges?: ReactNode;
  plot?: string;
  onBack: () => void;
  /** Actions: one primary button first, then the rest */
  children: ReactNode;
}) {
  return (
    <div className="container mx-auto px-4 pt-4">
      <Button variant="ghost" onClick={onBack} className="-ml-3">
        <ArrowLeft aria-hidden="true" />
        Volver
      </Button>
      <div className="mt-2 grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-x-4 gap-y-4 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-x-8">
        <img
          src={poster || "/placeholder.svg"}
          alt={`Póster de ${title}`}
          className="aspect-2/3 w-full rounded-lg border bg-muted object-cover md:row-span-2"
        />
        <header className="min-w-0 self-end md:self-start">
          <h1 className="text-2xl font-extrabold leading-tight [overflow-wrap:anywhere] md:text-5xl">{title}</h1>
          {originalTitle && originalTitle !== title && (
            <p className="mt-1 text-sm italic text-muted-foreground md:text-base">{originalTitle}</p>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {!!rating && (
              <span className="flex items-center gap-1 font-semibold text-foreground">
                <Star className="h-4 w-4 fill-highlight text-highlight" aria-label="Calificación" />
                {rating.toFixed(1)}
                {!!votes && <span className="font-normal text-muted-foreground">({votes.toLocaleString("es-ES")} votos)</span>}
              </span>
            )}
            {meta.filter(Boolean).map((m) => (
              <span key={String(m)}>{m}</span>
            ))}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {genres?.map((g) => (
              <Badge key={g} variant="outline">
                {genreLabel(g)}
              </Badge>
            ))}
            {badges}
          </div>
        </header>
        <div className="col-span-2 min-w-0 space-y-4 md:col-span-1 md:col-start-2">
          {plot && <p className="max-w-3xl leading-relaxed">{plot}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}

interface Person {
  id: string;
  displayName: string;
  primaryImage?: { url?: string };
}

export function PeopleSection({ title, people }: { title: string; people?: Person[] }) {
  if (!people?.length) return null;
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
        {people.map((person) => (
          <li key={person.id} className="flex min-w-0 items-center gap-3">
            <Avatar className="h-12 w-12">
              <AvatarImage src={person.primaryImage?.url || "/placeholder.svg"} alt="" className="object-cover" />
              <AvatarFallback>
                {person.displayName.split(" ").map((n) => n[0]).join("")}
              </AvatarFallback>
            </Avatar>
            <p className="min-w-0 text-sm font-semibold">{person.displayName}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function OriginSection({
  countries,
  languages,
}: {
  countries?: { code: string; name: string }[];
  languages?: { code: string; name: string }[];
}) {
  const rows = [
    ["Países", countries],
    ["Idiomas", languages],
  ] as const;
  if (!rows.some(([, list]) => list?.length)) return null;
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">Origen</h2>
      <dl className="space-y-2 text-sm">
        {rows.map(([label, list]) =>
          list?.length ? (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{list.map((x) => x.name).join(", ")}</dd>
            </div>
          ) : null,
        )}
      </dl>
    </section>
  );
}
