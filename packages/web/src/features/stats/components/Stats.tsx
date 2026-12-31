import { Skeleton } from "../../../shared/components/ui/skeleton";

interface Props {
  total: number;
  watched: number;
  watchLater: number;
  loading: boolean;
}

/** Home counters, drawn as a ticket stub. */
export function Stats({ total, watched, watchLater, loading }: Props) {
  const items = [
    { label: "Catálogo", value: total, color: "" },
    { label: "Vistas", value: watched, color: "text-watched" },
    { label: "Pendientes", value: watchLater, color: "text-watchlist" },
  ];

  return (
    <dl className="ticket grid w-full max-w-xl grid-cols-3 rounded-xl border bg-card py-3">
      {items.map(({ label, value, color }, i) => (
        <div key={label} className={`flex min-w-0 flex-col-reverse items-center px-3 ${i ? "ticket-divider" : ""}`}>
          <dt className="max-w-full truncate text-xs text-muted-foreground">{label}</dt>
          <dd className={`font-display text-2xl font-extrabold ${color}`}>
            {loading ? <Skeleton className="my-1 h-6 w-12" /> : value.toLocaleString("es-ES")}
          </dd>
        </div>
      ))}
    </dl>
  );
}
