const BASE_URL = "https://api.tiffara.com";
const MAX_ENTRIES = 500;

type Entry = { at: number; data: unknown };
const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

export const TTL = { title: 6 * 60 * 60 * 1000, episodes: 60 * 60 * 1000 };

export function isCached(path: string, ttlMs: number): boolean {
  const hit = cache.get(path);
  return !!hit && Date.now() - hit.at < ttlMs;
}

/**
 * GET api.tiffara.com (the only movies/series source).
 * In-memory TTL cache + dedupe of concurrent identical requests. Returns null when the API answers non-2xx.
 * shortcut: per-process cache, lost on restart and not shared between instances; use Redis if the API scales out.
 */
export async function tiffaraGet<T = any>(
  path: string,
  ttlMs: number = TTL.title,
): Promise<T | null> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data as T;

  const pending = inflight.get(path);
  if (pending) return (await pending) as T | null;

  const p = (async () => {
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      console.error(`tiffara ${path}: ${res.status} ${res.statusText}`);
      return null;
    }
    const data = await res.json();
    if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
    cache.set(path, { at: Date.now(), data });
    return data;
  })().finally(() => inflight.delete(path));

  inflight.set(path, p);
  return (await p) as T | null;
}

const BATCH_SIZE = 5; // API limit for /titles:batchGet
const BATCH_PARALLEL = 4;
const titlePath = (id: string) => `/titles/${encodeURIComponent(id)}`;

/**
 * Fetches many titles with /titles:batchGet (5 ids per call) instead of one /titles/{id} each.
 * Each title is cached under its single-title path, so tiffaraGet(`/titles/${id}`) hits it too.
 * Returns the titles found, in input order; unknown ids are skipped.
 */
export async function tiffaraBatchTitles(ids: string[], ttlMs: number = TTL.title): Promise<any[]> {
  const unique = [...new Set(ids.filter((id) => typeof id === "string" && id.trim()))];
  const missing = unique.filter((id) => !isCached(titlePath(id), ttlMs));

  const chunks: string[][] = [];
  for (let i = 0; i < missing.length; i += BATCH_SIZE) chunks.push(missing.slice(i, i + BATCH_SIZE));

  for (let i = 0; i < chunks.length; i += BATCH_PARALLEL) {
    await Promise.all(
      chunks.slice(i, i + BATCH_PARALLEL).map(async (chunk) => {
        const qs = chunk.map((id) => `titleIds=${encodeURIComponent(id)}`).join("&");
        try {
          const res = await fetch(`${BASE_URL}/titles:batchGet?${qs}`, { signal: AbortSignal.timeout(10000) });
          if (!res.ok) return console.error(`tiffara batchGet: ${res.status} ${res.statusText}`);
          const data = await res.json();
          for (const t of data?.titles ?? []) {
            if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
            cache.set(titlePath(t.id), { at: Date.now(), data: t });
          }
        } catch (err) {
          console.error("tiffara batchGet:", err);
        }
      }),
    );
  }

  return unique.map((id) => cache.get(titlePath(id))?.data).filter(Boolean);
}

export function clearTiffaraCache() {
  cache.clear();
}
