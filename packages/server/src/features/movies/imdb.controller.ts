import { Request, Response } from "express";
import { tiffaraGet, isCached, TTL } from "../../core/http/tiffara.js";

export async function fetchMoviesBatchRaw(
  ids: string[] | undefined | null,
  options?: {
    concurrentRequests?: number;
    delayMs?: number;
  },
) {
  if (!ids || !Array.isArray(ids) || ids.length === 0) return null;

  const MAX_IDS = 100;
  if (ids.length > MAX_IDS) ids = ids.slice(0, MAX_IDS);
  // options come from the client: clamp so 0 / huge values cannot hang the server
  const concurrentRequests = Math.min(
    Math.max(Math.floor(Number(options?.concurrentRequests)) || 4, 1),
    8,
  );
  const delayMs = Math.min(Math.max(Number(options?.delayMs) || 1000, 0), 2000);

  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += concurrentRequests) {
    batches.push(ids.slice(i, i + concurrentRequests));
  }

  const results: any[] = [];

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    let hitNetwork = false;
    const promises = batch.map(async (id) => {
      if (!id || typeof id !== "string" || !id.trim()) return null;
      const path = `/titles/${encodeURIComponent(id)}`;
      if (!isCached(path, TTL.title)) hitNetwork = true;
      try {
        return await tiffaraGet(path, TTL.title);
      } catch (err) {
        console.error(`Error al obtener título ${id}:`, err);
        return null;
      }
    });
    const titles = await Promise.all(promises);
    results.push(...titles.filter(Boolean));

    // throttle only when the upstream API was actually called
    if (hitNetwork && i < batches.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  return results;
}

export async function fetchMoviesBatchRawController(
  req: Request,
  res: Response,
) {
  const { ids, options } = req.body;

  if (!ids || !Array.isArray(ids)) {
    return res.status(400).json({ error: "IDs inválidos" });
  }

  try {
    const result = await fetchMoviesBatchRaw(ids, options);
    res.json({ movies: result });
  } catch (err) {
    res.status(500).json({ error: "Error interno" });
  }
}
