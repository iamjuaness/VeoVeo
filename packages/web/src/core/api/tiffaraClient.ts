const BASE_URL = "https://api.tiffara.com/";
const MAX_ENTRIES = 200;

export const TTL = {
  detail: 30 * 60 * 1000,
  list: 5 * 60 * 1000,
  search: 2 * 60 * 1000,
};

const cache = new Map<string, { at: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

/**
 * GET api.tiffara.com with in-memory TTL cache and dedupe of identical in-flight requests.
 * Throws on non-2xx so callers (and TanStack Query) see the failure instead of caching it.
 * shortcut: cache lives per tab and is lost on reload; persist to sessionStorage if reloads become a cost.
 */
export async function tiffaraJson<T = any>(
  path: string,
  ttlMs: number = TTL.detail,
): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data as T;

  const pending = inflight.get(path);
  if (pending) return (await pending) as T;

  const p = (async () => {
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    const data = await res.json();
    if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
    cache.set(path, { at: Date.now(), data });
    return data;
  })().finally(() => inflight.delete(path));

  inflight.set(path, p);
  return (await p) as T;
}
