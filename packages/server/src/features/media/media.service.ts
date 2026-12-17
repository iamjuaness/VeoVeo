import MediaCacheModel, { IMediaCache } from "./media.model.js";
import { tiffaraGet, tiffaraBatchTitles, TTL } from "../../core/http/tiffara.js";

// rating and poster drift over time: cached titles older than this are refetched
const STALE_MS = 7 * 24 * 60 * 60 * 1000;
// shortcut: one read refreshes at most this many titles; heavy libraries catch up over a few visits
const MAX_REFRESH = 50;

// API title -> MediaCache fields (totalEpisodes/status are owned by the series controller)
const toCacheFields = (data: any) => ({
  type: data.type,
  title: data.primaryTitle || data.originalTitle || "Unknown Title",
  year: data.startYear || 0,
  endYear: data.endYear,
  genres: data.genres || [],
  rating: data.rating?.aggregateRating || 0,
  description: data.plot || "",
  poster: data.primaryImage?.url || "",
  backdrop: data.primaryImage?.url || "",
  duration: data.runtimeSeconds || 0,
  lastUpdated: new Date(),
});

const isStale = (m?: { lastUpdated?: Date | string } | null) =>
  !m?.lastUpdated || Date.now() - new Date(m.lastUpdated).getTime() >= STALE_MS;

/**
 * Ensures a single media item is in the cache.
 * If not found, fetches from api.tiffara.com and saves to DB.
 * This is called on-demand as movies/series are accessed.
 */
export async function ensureMediaInCache(
  id: string,
): Promise<IMediaCache | null> {
  if (!id) return null;

  // Try to find in cache first
  const cached = await MediaCacheModel.findOne({ id });
  if (cached && !isStale(cached)) return cached;

  try {
    const data = await tiffaraGet(`/titles/${encodeURIComponent(id)}`, TTL.title);
    if (!data) return null;

    // upsert: two concurrent requests for the same title must not hit the unique index.
    // $set also refreshes stale entries (rating, poster, endYear change over time).
    return await MediaCacheModel.findOneAndUpdate(
      { id: data.id },
      { $set: toCacheFields(data), $setOnInsert: { id: data.id } },
      { upsert: true, new: true },
    );
  } catch (error) {
    // API down: serve the stale copy rather than nothing
    if (cached) return cached;
    console.error(`Exception while fetching/caching media ${id}:`, error);
    return null;
  }
}

/** Fetches the given titles with batchGet and upserts them into MediaCache. Returns how many were saved. */
export async function refreshMediaCache(ids: string[]): Promise<number> {
  const titles = await tiffaraBatchTitles(ids);
  if (!titles.length) return 0;
  await MediaCacheModel.bulkWrite(
    titles.map((t) => ({
      updateOne: {
        filter: { id: t.id },
        update: { $set: toCacheFields(t), $setOnInsert: { id: t.id } },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  return titles.length;
}

/**
 * Fire-and-forget: refetches ids that are missing from `cached` or stale, so the next read has
 * fresh posters/ratings. Never blocks or fails the current request.
 */
export function refreshStaleInBackground(
  ids: string[],
  cached: Map<string, { lastUpdated?: Date | string }>,
): void {
  const todo = [...new Set(ids)].filter((id) => id && isStale(cached.get(id))).slice(0, MAX_REFRESH);
  if (!todo.length) return;
  refreshMediaCache(todo).catch((err) => console.error("refreshStaleInBackground:", err));
}


/**
 * Enriches a list of items with metadata STRICTLY from the database.
 * Does NOT fetch from API if missing (returns item without metadata or partial).
 * @param items List of objects (e.g. from User model)
 * @param idField Field name containing the IMDb ID
 */
export async function enrichMediaList(
  items: any[],
  idField: string,
): Promise<any[]> {
  if (!items || items.length === 0) return [];

  // 1. Collect all IDs
  const ids = items.map((item) => item[idField]).filter(Boolean);
  const uniqueIds = [...new Set(ids)];

  // 2. Fetch all metadata from DB in one query
  const cachedDocs = await MediaCacheModel.find({
    id: { $in: uniqueIds },
  });

  // 3. Create a map for quick lookup
  const cacheMap = new Map<string, IMediaCache>();
  cachedDocs.forEach((doc) => {
    cacheMap.set(doc.id, doc);
  });

  // 4. Merge metadata
  return items.map((item) => {
    const id = item[idField];
    const metadata = cacheMap.get(id);

    if (!metadata) {
      // If not in DB, return item as is (or with minimal info if needed)
      // Per requirements: DO NOT fetch from API here.
      return {
        ...item,
        id: id, // Ensure ID is present for frontend
        // Metadata fields will be missing, handled by frontend placeholder/loading
      };
    }

    return {
      ...item,
      id: metadata.id,
      title: metadata.title,
      poster: metadata.poster,
      backdrop: metadata.backdrop,
      year: metadata.year,
      endYear: metadata.endYear,
      genres: metadata.genres,
      rating: metadata.rating,
      description: metadata.description,
      type: metadata.type,
    };
  });
}
