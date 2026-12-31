import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Tv } from "lucide-react";
import { Button } from "../../shared/components/ui/button";
import { API_BASE_URL } from "../../shared/utils/urls";

const REGIONS: Record<string, string> = {
  CO: "Colombia",
  MX: "México",
  AR: "Argentina",
  CL: "Chile",
  PE: "Perú",
  EC: "Ecuador",
  ES: "España",
  US: "Estados Unidos",
};

const GROUPS = [
  ["flatrate", "Con suscripción"],
  ["free", "Gratis"],
  ["ads", "Gratis con anuncios"],
  ["rent", "Alquiler"],
  ["buy", "Compra"],
] as const;

type Provider = { name: string; logo?: string };
type Data = { configured: boolean; link?: string } & Partial<Record<(typeof GROUPS)[number][0], Provider[]>>;

function initialRegion() {
  const saved = localStorage.getItem("watchRegion");
  const fromBrowser = navigator.language.split("-")[1]?.toUpperCase();
  return [saved, fromBrowser].find((r) => r && r in REGIONS) || "CO";
}

export function WatchProviders({
  imdbId,
  type,
  title,
  className = "",
}: {
  imdbId: string;
  type: "movie" | "tv";
  title: string;
  className?: string;
}) {
  const [region, setRegion] = useState(initialRegion);
  // Ask the API only after the user presses the button. The id resets it on a new title.
  const [openId, setOpenId] = useState<string | null>(null);
  const open = openId === imdbId;
  const { data, isLoading, isError } = useQuery<Data>({
    queryKey: ["watch", type, imdbId, region],
    queryFn: async () => {
      const res = await fetch(`${API_BASE_URL}api/watch/${type}/${imdbId}?region=${region}`);
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    },
    staleTime: 60 * 60 * 1000,
    enabled: open,
  });

  const groups = GROUPS.filter(([key]) => data?.[key]?.length);
  const search = `https://www.justwatch.com/${region.toLowerCase()}/${region === "US" ? "search" : "buscar"}?q=${encodeURIComponent(title)}`;

  if (!open) {
    return (
      <Button variant="outline" className={`w-full ${className}`} onClick={() => setOpenId(imdbId)}>
        <Tv className="h-4 w-4 text-primary" aria-hidden="true" /> Dónde ver
      </Button>
    );
  }

  return (
    <section aria-label="Dónde ver" className={`rounded-xl border bg-card p-4 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg font-bold">
          <Tv className="h-5 w-5 text-primary" aria-hidden="true" /> Dónde ver
        </h3>
        <select
          aria-label="País"
          value={region}
          onChange={(e) => {
            setRegion(e.target.value);
            localStorage.setItem("watchRegion", e.target.value);
          }}
          className="h-10 rounded-lg border bg-background px-2 text-sm"
        >
          {Object.entries(REGIONS).map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Buscando plataformas…</p>}
      {isError && <p className="text-sm text-muted-foreground">No pudimos consultar las plataformas.</p>}
      {data?.configured && !groups.length && (
        <p className="text-sm text-muted-foreground">Sin plataformas conocidas en {REGIONS[region]}.</p>
      )}

      {groups.map(([key, label]) => (
        <div key={key} className="mb-3">
          <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{label}</p>
          <ul className="flex flex-wrap gap-2">
            {data![key]!.map((p) => (
              <li key={p.name} className="flex items-center gap-2 rounded-lg border bg-muted/40 py-1 pl-1 pr-2 text-sm">
                {p.logo && <img src={p.logo} alt="" className="h-7 w-7 rounded-md" loading="lazy" />}
                {p.name}
              </li>
            ))}
          </ul>
        </div>
      ))}

      <a
        href={data?.link || search}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
      >
        {data?.link ? "Ver enlaces" : "Buscar en JustWatch"}
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
      {data?.configured && (
        <p className="mt-2 text-xs text-muted-foreground">Datos de JustWatch vía TMDB.</p>
      )}
    </section>
  );
}
