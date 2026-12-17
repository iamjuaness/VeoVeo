import { Request, Response } from "express";
import { tiffaraBatchTitles } from "../../core/http/tiffara.js";

// options ({ concurrentRequests, delayMs }) are still accepted from old clients but ignored:
// /titles:batchGet already cuts upstream calls 5x and tiffaraBatchTitles caps parallelism
export async function fetchMoviesBatchRaw(
  ids: string[] | undefined | null,
  _options?: unknown,
) {
  if (!ids || !Array.isArray(ids) || ids.length === 0) return null;
  const MAX_IDS = 100;
  return tiffaraBatchTitles(ids.slice(0, MAX_IDS));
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
