import { Router } from "express";
import { rateLimit } from "../../core/middleware/rateLimit.js";

// Source: TMDB "watch providers" (data by JustWatch). Free API key: https://www.themoviedb.org/settings/api
const TMDB = "https://api.themoviedb.org/3";
const TTL = 6 * 60 * 60 * 1000;
const KINDS = ["flatrate", "free", "ads", "rent", "buy"] as const;

const cache = new Map<string, { at: number; data: Record<string, any> }>();

async function tmdbGet(path: string, key: string): Promise<any> {
  const bearer = key.startsWith("eyJ"); // v4 read token or v3 key
  const url = bearer ? `${TMDB}${path}` : `${TMDB}${path}${path.includes("?") ? "&" : "?"}api_key=${key}`;
  const res = await fetch(url, {
    headers: bearer ? { Authorization: `Bearer ${key}` } : {},
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw Object.assign(new Error(`tmdb ${res.status}`), { status: 502 });
  return res.json();
}

/** All regions for one IMDb id, from cache when possible. */
async function providersByRegion(type: "movie" | "tv", imdbId: string, key: string) {
  const cacheKey = `${type}:${imdbId}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < TTL) return hit.data;

  const found = await tmdbGet(`/find/${imdbId}?external_source=imdb_id`, key);
  const tmdbId = (type === "movie" ? found.movie_results : found.tv_results)?.[0]?.id;
  const data = tmdbId ? ((await tmdbGet(`/${type}/${tmdbId}/watch/providers`, key)).results ?? {}) : {};

  if (cache.size >= 500) cache.delete(cache.keys().next().value!);
  cache.set(cacheKey, { at: Date.now(), data });
  return data;
}

const router = Router();
router.use(rateLimit(120, 60 * 1000));

// GET /api/watch/:type/:imdbId?region=CO  (public)
router.get("/:type/:imdbId", async (req, res) => {
  const { type, imdbId } = req.params;
  const region = String(req.query.region ?? "CO").toUpperCase();
  if ((type !== "movie" && type !== "tv") || !/^tt\d{5,12}$/.test(imdbId) || !/^[A-Z]{2}$/.test(region)) {
    return res.status(400).json({ message: "Invalid request" });
  }
  const key = process.env.TMDB_API_KEY;
  if (!key) return res.json({ configured: false });

  const entry = (await providersByRegion(type, imdbId, key))[region] ?? {};
  const out: Record<string, unknown> = { configured: true, link: entry.link };
  for (const kind of KINDS) {
    out[kind] = (entry[kind] ?? []).map((p: any) => ({
      name: p.provider_name,
      logo: p.logo_path ? `https://image.tmdb.org/t/p/w92${p.logo_path}` : undefined,
    }));
  }
  res.json(out);
});

export default router;
