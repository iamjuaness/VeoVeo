import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../shared/components/ui/button";
import { Progress } from "../../shared/components/ui/progress";
import { tiffaraJson, TTL } from "../../core/api/tiffaraClient";
import { addOrIncrementWatched, getUserMovieStatus, toggleWatchLaterApi } from "../movies/services/movie";
import { getUserReviews, upsertReview } from "../social/services/review";
import { buildItems, pickMatch, toLetterboxdCsv, unzipExport, type LbItem } from "./letterboxd";

async function readFiles(list: FileList) {
  const files: Record<string, string> = {};
  for (const f of Array.from(list)) {
    if (f.name.toLowerCase().endsWith(".zip")) Object.assign(files, await unzipExport(await f.arrayBuffer()));
    else files[f.name.toLowerCase()] = await f.text();
  }
  return buildItems(files);
}

export function LetterboxdImport() {
  const queryClient = useQueryClient();
  const [items, setItems] = useState<LbItem[] | null>(null);
  const [done, setDone] = useState(0);
  const [running, setRunning] = useState(false);
  const [missing, setMissing] = useState<string[] | null>(null);
  const stop = useRef(false);
  // Stop when the window closes, so a second import cannot run at the same time.
  useEffect(() => () => void (stop.current = true), []);

  const choose = async (list: FileList | null) => {
    if (!list?.length) return;
    setMissing(null);
    try {
      const found = await readFiles(list);
      if (!found.length) return toast.error("No encontramos datos de Letterboxd en ese archivo");
      setItems(found);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No pudimos leer el archivo");
    }
  };

  // The import only adds data: it never removes or overwrites what CineMate already has.
  const run = async () => {
    if (!items) return;
    stop.current = false;
    setRunning(true);
    setDone(0);
    const failed: string[] = [];
    try {
      const status = await getUserMovieStatus();
      const reviewed = new Set((await getUserReviews()).map((r) => r.mediaId));
      const days = new Map<string, Set<string>>(
        status.moviesWatched.map((m: { id: string; watchedAt?: string[] }) => [
          m.id,
          new Set((m.watchedAt ?? []).map((d) => d.slice(0, 10))),
        ]),
      );
      const later = new Set<string>(status.watchLater.map((m: { id: string }) => m.id));

      for (const [index, item] of items.entries()) {
        if (stop.current) break;
        // A long export must stay below the rate limit of the search API
        await new Promise((resolve) => setTimeout(resolve, 300));
        try {
          const data = await tiffaraJson(`search/titles?query=${encodeURIComponent(item.name)}&limit=20`, TTL.search);
          const match = pickMatch(item, data.titles ?? []);
          if (!match) {
            failed.push(`${item.name} (${item.year})`);
          } else if (item.watched) {
            const known = days.get(match.id);
            const watchedAt = item.dates.filter((d) => !known?.has(d)).map((d) => `${d}T12:00:00.000Z`);
            if (!known || watchedAt.length) {
              await addOrIncrementWatched({ movieId: match.id, duration: match.runtimeSeconds ?? 0, watchedAt });
            }
            if ((item.rating !== undefined || item.review) && !reviewed.has(match.id)) {
              await upsertReview({
                mediaId: match.id,
                mediaType: "movie",
                rating: item.rating ?? 0,
                comment: item.review,
              });
            }
          } else if (!days.has(match.id) && !later.has(match.id)) {
            await toggleWatchLaterApi({ movieId: match.id });
            later.add(match.id);
          }
        } catch (err) {
          console.error("Letterboxd import:", item.name, err);
          failed.push(`${item.name} (${item.year})`);
        }
        setDone(index + 1);
      }
      setMissing(failed);
      queryClient.invalidateQueries();
    } catch (err) {
      console.error("Letterboxd import:", err);
      toast.error("No pudimos empezar la importación. Intenta de nuevo.");
    } finally {
      setRunning(false);
    }
  };

  const exportCsv = async () => {
    try {
      const [status, reviews] = await Promise.all([getUserMovieStatus(), getUserReviews()]);
      const url = URL.createObjectURL(
        new Blob([toLetterboxdCsv(status.moviesWatched, reviews)], { type: "text/csv" }),
      );
      const a = Object.assign(document.createElement("a"), { href: url, download: "cinemate-peliculas.csv" });
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("No pudimos exportar tus películas");
    }
  };

  const count = (f: (i: LbItem) => unknown) => items?.filter(f).length ?? 0;

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div>
        <h4 className="font-semibold">Importar desde Letterboxd</h4>
        <p className="text-sm text-muted-foreground">
          En Letterboxd abre Settings, Data, Export your data. Sube aquí el archivo .zip.
        </p>
      </div>
      <input
        type="file"
        accept=".zip,.csv"
        multiple
        aria-label="Archivo de Letterboxd"
        disabled={running}
        onChange={(e) => choose(e.target.files)}
        className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-1.5"
      />

      {items && (
        <>
          <p className="text-sm">
            {count((i) => i.watched)} vistas, {count((i) => i.rating !== undefined)} puntuaciones,{" "}
            {count((i) => i.review)} reseñas, {count((i) => !i.watched && i.watchlist)} pendientes.
          </p>
          {running ? (
            <div className="space-y-2" role="status">
              <Progress value={(done / items.length) * 100} />
              <p className="text-sm text-muted-foreground">
                {done} de {items.length}. No cierres esta ventana.
              </p>
              <Button variant="outline" size="sm" onClick={() => (stop.current = true)}>
                Detener
              </Button>
            </div>
          ) : (
            <Button onClick={run} className="gap-2">
              <Upload className="h-4 w-4" /> Importar
            </Button>
          )}
        </>
      )}

      {missing && (
        <div role="status" className="text-sm">
          <p className="font-medium">
            Importación terminada: {done - missing.length} de {done}.
          </p>
          {missing.length > 0 && (
            <details>
              <summary>{missing.length} sin coincidencia</summary>
              <ul className="max-h-32 overflow-y-auto text-muted-foreground">
                {missing.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      <Button variant="ghost" size="sm" onClick={exportCsv} disabled={running} className="gap-2">
        <Download className="h-4 w-4" /> Exportar mis películas (CSV)
      </Button>
    </div>
  );
}
