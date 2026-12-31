import { Request, Response } from "express";
import { tiffaraGet, TTL } from "../../core/http/tiffara.js";
import { fetchMoviesBatchRaw } from "../movies/imdb.controller.js";

// tiffara serves movies and series from the same /titles endpoint
export async function fetchSeriesBatchRaw(
  ids: string[] | undefined | null,
  options?: unknown,
) {
  return fetchMoviesBatchRaw(ids, options);
}

export async function fetchSeriesBatchRawController(
  req: Request,
  res: Response,
) {
  const { ids, options } = req.body;

  if (!ids || !Array.isArray(ids)) {
    return res.status(400).json({ error: "IDs inválidos" });
  }

  try {
    const result = await fetchSeriesBatchRaw(ids, options);
    res.json({ series: result });
  } catch (err) {
    res.status(500).json({ error: "Error interno" });
  }
}

// Fetch series detail with seasons
export async function fetchSeriesDetail(req: Request, res: Response) {
  const id = encodeURIComponent(req.params.id);

  try {
    const [seriesData, seasonsData] = await Promise.all([
      tiffaraGet(`/titles/${id}`, TTL.title),
      tiffaraGet(`/titles/${id}/seasons`, TTL.episodes).catch(() => null),
    ]);

    if (!seriesData) {
      return res.status(404).json({ error: "Serie no encontrada" });
    }

    res.json({ ...seriesData, seasons: seasonsData?.seasons || [] });
  } catch (err) {
    res.status(500).json({ error: "Error interno" });
  }
}

// Fetch episodes for a specific season
export async function fetchSeasonEpisodes(req: Request, res: Response) {
  const id = encodeURIComponent(req.params.id);
  const season = encodeURIComponent(req.params.season);

  try {
    const data = await tiffaraGet(
      `/titles/${id}/episodes?season=${season}`,
      TTL.episodes,
    );
    if (!data) {
      return res.status(404).json({ error: "Episodios no encontrados" });
    }
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: "Error interno" });
  }
}

// New helper to avoid redundant calls (each page is cached by tiffaraGet)
// It throws if a page is missing. A partial list must not look complete.
export async function getAllEpisodesInternal(id: string): Promise<any[]> {
  const allEpisodes: any[] = [];
  let pageToken: string | undefined;
  let pages = 0;

  do {
    const data: any = await tiffaraGet(
      `/titles/${encodeURIComponent(id)}/episodes${
        pageToken ? `?pageToken=${encodeURIComponent(pageToken)}` : ""
      }`,
      TTL.episodes,
    );
    if (!data) throw new Error(`Episode fetch failed for ${id}`);
    allEpisodes.push(...(data.episodes || []));
    pageToken = data.nextPageToken;
  } while (pageToken && ++pages < 100); // guard: a repeating token must not loop forever
  if (pageToken) throw new Error(`Episode list too long for ${id}`);
  return allEpisodes;
}

// Helper for internal use: season list with episode counts
export async function getSeriesSeasonsInternal(id: string) {
  const seasonMap = new Map<string, number>();
  for (const ep of await getAllEpisodesInternal(id)) {
    if (ep.season) {
      const s = String(ep.season);
      seasonMap.set(s, (seasonMap.get(s) || 0) + 1);
    }
  }
  return Array.from(seasonMap.entries())
    .map(([season, episodeCount]) => ({ season, episodeCount }))
    .sort((a, b) => Number(a.season) - Number(b.season));
}

// Specials come from the API as season "unknown" and without episodeNumber.
// They are stored as season 0 with a stable number (release order) so they can be tracked.
const isSpecialSeason = (s: unknown) =>
  s === undefined || s === null || s === "" || s === "unknown" || Number(s) === 0;

export function numberSpecials(eps: any[]): any[] {
  const key = (e: any) => {
    const d = e.releaseDate || {};
    return `${String(d.year || 9999).padStart(4, "0")}${String(d.month || 0).padStart(2, "0")}${String(d.day || 0).padStart(2, "0")}${e.id}`;
  };
  return [...eps].sort((a, b) => key(a).localeCompare(key(b))).map((e, i) => ({ ...e, episodeNumber: i + 1 }));
}

// Helper for internal use. season "0" (or "unknown") = specials
export async function getSeasonEpisodesInternal(
  id: string,
  season: string,
): Promise<any[]> {
  const all = await getAllEpisodesInternal(id);
  if (isSpecialSeason(season)) return numberSpecials(all.filter((e: any) => isSpecialSeason(e.season)));
  return all.filter((e: any) => String(e.season) === String(season));
}
