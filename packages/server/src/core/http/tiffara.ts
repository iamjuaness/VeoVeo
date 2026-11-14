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

export function clearTiffaraCache() {
  cache.clear();
}
