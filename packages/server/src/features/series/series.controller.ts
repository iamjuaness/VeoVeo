import { Request, Response } from "express";
import mongoose from "mongoose";
import User from "../users/user.model.js";
import MediaCacheModel from "../media/media.model.js";
import { io } from "../../app.js";
import {
  getSeriesSeasonsInternal,
  getSeasonEpisodesInternal,
  getAllEpisodesInternal,
} from "./imdb-series.controller.js";
import { ensureMediaInCache, enrichMediaList } from "../media/media.service.js";

const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length < 32;
const isPosInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 10000;

async function getEnrichedSeriesWatched(
  userId: string | undefined,
  seriesId: string
) {
  const [result] = await User.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(userId) } },
    { $unwind: { path: "$seriesWatched", preserveNullAndEmptyArrays: true } },
    { $match: { "seriesWatched.seriesId": seriesId } },
    {
      $lookup: {
        from: MediaCacheModel.collection.name,
        localField: "seriesWatched.seriesId",
        foreignField: "id",
        as: "seriesMeta",
      },
    },
    {
      $addFields: {
        seriesDetail: { $arrayElemAt: ["$seriesMeta", 0] },
      },
    },
    {
      $project: {
        id: "$seriesWatched.seriesId",
        seriesId: "$seriesWatched.seriesId",
        isCompleted: { $ifNull: ["$seriesWatched.isCompleted", false] },
        episodes: "$seriesWatched.episodes",
        type: { $ifNull: ["$seriesDetail.type", "tvSeries"] },
        title: { $ifNull: ["$seriesDetail.title", "Unknown Series"] },
        year: "$seriesDetail.year",
        endYear: "$seriesDetail.endYear",
        genres: { $ifNull: ["$seriesDetail.genres", []] },
        rating: "$seriesDetail.rating",
        description: { $ifNull: ["$seriesDetail.description", ""] },
        poster: { $ifNull: ["$seriesDetail.poster", ""] },
        backdrop: { $ifNull: ["$seriesDetail.backdrop", ""] },
        lastUpdated: "$seriesDetail.lastUpdated",
      },
    },
  ]);

  return result || null;
}

async function getEnrichedSeriesWatchLater(seriesId: string) {
  const media = await MediaCacheModel.findOne({ id: seriesId });
  if (!media) return null;

  return {
    id: media.id,
    seriesId: media.id,
    watchLater: true,
    type: media.type as "movie" | "tvSeries" | "tvMiniSeries",
    title: media.title,
    year: media.year,
    endYear: media.endYear,
    genres: media.genres,
    rating: media.rating,
    description: media.description,
    poster: media.poster,
    backdrop: media.backdrop,
    lastUpdated: media.lastUpdated,
  };
}

// POST /api/user/series/watch-later
// Body: { seriesId: string }
export async function toggleSeriesWatchLater(req: Request, res: Response) {
  const { id } = req;
  const { seriesId } = req.body;

  if (!isId(seriesId)) return res.status(400).json({ message: "Invalid series" });

  const user = await User.findById(id);
  if (!user) return res.status(404).json({ message: "User not found" });

  let newSeriesData;
  let isAdding = false;

  if (user.seriesWatchLater.includes(seriesId)) {
    user.seriesWatchLater = user.seriesWatchLater.filter(
      (id) => id !== seriesId
    );
  } else {
    await ensureMediaInCache(seriesId);
    user.seriesWatchLater.push(seriesId);
    isAdding = true;

    newSeriesData = await getEnrichedSeriesWatchLater(seriesId);
  }
  await user.save();

  io.to(String(id)).emit("series-watch-later-toggled", {
    seriesId,
    seriesWatchLater: user.seriesWatchLater,
    newSeries: isAdding ? newSeriesData : null,
  });

  return res.json({ seriesWatchLater: user.seriesWatchLater });
}

// GET /api/user/series/status
export async function getUserSeriesStatus(req: Request, res: Response) {
  const { id } = req;

  const [result] = await User.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(id) } },
    {
      $project: {
        seriesWatched: 1,
        seriesWatchLater: 1,
      },
    },
    // 1. Enrich Watch Later (Strings)
    {
      $lookup: {
        from: MediaCacheModel.collection.name,
        localField: "seriesWatchLater",
        foreignField: "id",
        as: "watchLaterDetails",
      },
    },
    // 2. Unwind seriesWatched (Objects)
    {
      $unwind: {
        path: "$seriesWatched",
        preserveNullAndEmptyArrays: true,
      },
    },
    // 3. Lookup metadata for seriesWatched
    {
      $lookup: {
        from: MediaCacheModel.collection.name,
        localField: "seriesWatched.seriesId",
        foreignField: "id",
        as: "watchedDetails",
      },
    },
    // 4. Merge
    {
      $addFields: {
        seriesMeta: { $arrayElemAt: ["$watchedDetails", 0] },
      },
    },
    // 5. Group back
    {
      $group: {
        _id: "$_id",
        watchLaterDetails: { $first: "$watchLaterDetails" },
        seriesWatched: {
          $push: {
            $cond: [
              { $ifNull: ["$seriesWatched.seriesId", false] },
              {
                id: "$seriesWatched.seriesId",
                seriesId: "$seriesWatched.seriesId",
                isCompleted: {
                  $cond: [
                    {
                      $and: [
                        { $ifNull: ["$seriesWatched.isCompleted", false] },
                        {
                          $or: [
                            { $not: ["$seriesMeta.totalEpisodes"] },
                            {
                              $gte: [
                                { $size: "$seriesWatched.episodes" },
                                "$seriesMeta.totalEpisodes",
                              ],
                            },
                          ],
                        },
                      ],
                    },
                    true,
                    false,
                  ],
                },
                episodes: "$seriesWatched.episodes",

                // Full Metadata
                type: { $ifNull: ["$seriesMeta.type", "tvSeries"] },
                title: { $ifNull: ["$seriesMeta.title", "Unknown Series"] },
                year: "$seriesMeta.year",
                endYear: "$seriesMeta.endYear",
                genres: { $ifNull: ["$seriesMeta.genres", []] },
                rating: "$seriesMeta.rating",
                description: { $ifNull: ["$seriesMeta.description", ""] },
                poster: { $ifNull: ["$seriesMeta.poster", ""] },
                backdrop: { $ifNull: ["$seriesMeta.backdrop", ""] },
                lastUpdated: "$seriesMeta.lastUpdated",
                totalEpisodes: "$seriesMeta.totalEpisodes",
                status: "$seriesMeta.status",
              },
              "$$REMOVE",
            ],
          },
        },
      },
    },
    {
      $project: {
        seriesWatched: 1,
        seriesWatchLater: {
          $map: {
            input: "$watchLaterDetails",
            as: "wl",
            in: {
              id: "$$wl.id",
              seriesId: "$$wl.id",
              watchLater: true,

              // Full Metadata
              type: { $ifNull: ["$$wl.type", "tvSeries"] },
              title: "$$wl.title",
              year: "$$wl.year",
              endYear: "$$wl.endYear",
              genres: { $ifNull: ["$$wl.genres", []] },
              rating: "$$wl.rating",
              description: { $ifNull: ["$$wl.description", ""] },
              poster: "$$wl.poster",
              backdrop: { $ifNull: ["$$wl.backdrop", ""] },
              lastUpdated: "$$wl.lastUpdated",
            },
          },
        },
      },
    },
  ]);

  if (!result) return res.status(404).json({ message: "User not found" });

  const response = {
    seriesWatched: result.seriesWatched || [],
    seriesWatchLater: result.seriesWatchLater || [],
    stats: {
      watchedCount:
        result.seriesWatched?.filter((s: any) => s.isCompleted).length || 0,
      inProgressCount:
        result.seriesWatched?.filter((s: any) => !s.isCompleted).length || 0,
      watchLaterCount: result.seriesWatchLater?.length || 0,
    },
  };

  res.json(response);
}

// POST /api/user/series/episodes/watched
// Body: { seriesId: string, seasonNumber: number, episodeNumber: number, force: boolean }
export async function toggleEpisodeWatched(req: Request, res: Response) {
  const { id } = req;
  const { seriesId, seasonNumber, episodeNumber, force } = req.body; // force = true means ADD even if exists (increment)

  if (!isId(seriesId) || !isPosInt(seasonNumber) || !isPosInt(episodeNumber)) {
    return res.status(400).json({ message: "Invalid episode" });
  }

  const user = await User.findById(id);
  if (!user) return res.status(404).json({ message: "User not found" });

  // Cache series metadata
  await ensureMediaInCache(seriesId);

  // Find or create series entry
  let seriesEntry = user.seriesWatched.find((s) => s.seriesId === seriesId);
  if (!seriesEntry) {
    // @ts-ignore
    seriesEntry = { seriesId, episodes: [] };
    user.seriesWatched.push(seriesEntry);
    seriesEntry = user.seriesWatched[user.seriesWatched.length - 1]; // subdoc, not the plain object
  }

  // Check if episode already watched
  const existingEpValue = seriesEntry.episodes.find(
    (e) => e.seasonNumber === seasonNumber && e.episodeNumber === episodeNumber
  );

  if (existingEpValue) {
    if (force) {
      // Increment count
      // @ts-ignore
      existingEpValue.count = (existingEpValue.count || 1) + 1;
      existingEpValue.watchedAt = new Date();
    } else {
      const idx = seriesEntry.episodes.indexOf(existingEpValue);
      seriesEntry.episodes.splice(idx, 1);
    }
  } else {
    // Add episode (mark as watched)
    seriesEntry.episodes.push({
      seasonNumber,
      episodeNumber,
      watchedAt: new Date(),
      // @ts-ignore
      count: 1,
    });
  }

  // Clean up if empty
  if (seriesEntry.episodes.length === 0) {
    user.seriesWatched = user.seriesWatched.filter(
      (s) => s.seriesId !== seriesId
    );
  }

  // Check completion after toggle
  await checkSeriesCompletion(seriesId, seriesEntry);

  user.markModified("seriesWatched");
  await user.save();

  const enrichedSeries = await getEnrichedSeriesWatched(id, seriesId);

  io.to(String(id)).emit("episode-watched-toggled", {
    seriesId,
    seasonNumber,
    episodeNumber,
    series: enrichedSeries,
  });

  return res.json({ seriesWatched: user.seriesWatched });
}

/**
 * Helper to check if a series is fully watched
 */
async function checkSeriesCompletion(seriesId: string, seriesEntry: any) {
  try {
    // 1. Try to get totalEpisodes from cache first
    const cache = await MediaCacheModel.findOne({ id: seriesId });
    let totalEpisodesCount = cache?.totalEpisodes;

    // 2. Determine if we need a fresh fetch
    // Refresh if: 
    // - Not in cache
    // - Cache is older than 24h AND series is not "Ended"
    // - Force update if somehow we have more episodes watched than total (cache mismatch)
    const isRecentlyUpdated =
      cache &&
      Date.now() - new Date(cache.lastUpdated).getTime() < 1000 * 60 * 60 * 24;
    const needsRefresh =
      !totalEpisodesCount ||
      (!isRecentlyUpdated && cache?.status !== "Ended") ||
      seriesEntry.episodes.length > (totalEpisodesCount || 0);

    if (needsRefresh) {
      const allEpisodes = await getAllEpisodesInternal(seriesId);
      // specials (season 0 / no season) are not tracked by markAll, so they must not block completion
      totalEpisodesCount = allEpisodes.filter((e: any) => Number(e.season) > 0).length;

      // Update MediaCache with new count and refresh timestamp
      await MediaCacheModel.updateOne(
        { id: seriesId },
        {
          $set: {
            totalEpisodes: totalEpisodesCount,
            lastUpdated: new Date(),
          },
        }
      );
    }

    // 3. Mark completion
    if (
      totalEpisodesCount! > 0 &&
      seriesEntry.episodes.filter((e: any) => e.seasonNumber > 0).length >=
        totalEpisodesCount!
    ) {
      seriesEntry.isCompleted = true;
    } else {
      seriesEntry.isCompleted = false;
    }
  } catch (err) {
    console.error("Error checking series completion:", err);
  }
}

// POST /api/user/series/season/watched
// Body: { seriesId: string, seasonNumber: number, episodes?: { episodeNumber: number }[], increment?: boolean }
export async function markSeasonWatched(req: Request, res: Response) {
  const { id } = req;
  const { seriesId, seasonNumber, episodes, increment } = req.body;

  if (!isId(seriesId) || !isPosInt(seasonNumber)) {
    return res.status(400).json({ message: "Invalid season" });
  }

  const user = await User.findById(id);
  if (!user) return res.status(404).json({ message: "User not found" });

  // Cache series metadata
  await ensureMediaInCache(seriesId);

  // Find or create series entry
  let seriesEntry = user.seriesWatched.find((s) => s.seriesId === seriesId);
  if (!seriesEntry) {
    // @ts-ignore
    seriesEntry = { seriesId, episodes: [] };
    user.seriesWatched.push(seriesEntry);
    seriesEntry = user.seriesWatched[user.seriesWatched.length - 1]; // subdoc, not the plain object
  }

  const now = new Date();
  let madeChanges = false;
  let targetEpisodes: { episodeNumber: number }[] = [];

  // 1. Determine Episode List (Client provided OR Server Fetch)
  if (Array.isArray(episodes) && episodes.length > 0) {
    // client list: bounded and sanitised (NaN / negative / huge numbers would be stored as is)
    targetEpisodes = episodes
      .slice(0, 500)
      .filter((e: any) => isPosInt(e?.episodeNumber) && e.episodeNumber > 0)
      .map((e: any) => ({ episodeNumber: e.episodeNumber }));
  } else {
    // Server-side fetch (Auth source)
    try {
      const fetchedEps = await getSeasonEpisodesInternal(
        seriesId,
        String(seasonNumber)
      );

      targetEpisodes = fetchedEps.map((e: any) => ({
        episodeNumber: Number(e.episodeNumber),
      }));
      // Filter valid
      targetEpisodes = targetEpisodes.filter(
        (e) => !isNaN(e.episodeNumber) && e.episodeNumber > 0
      );
    } catch (err) {
      console.error(
        `Failed to fetch internal episodes for season ${seasonNumber}`,
        err
      );
      return res
        .status(500)
        .json({ message: "Error fetching season episodes" });
    }
  }

  // 2. Process Episodes
  targetEpisodes.forEach((epInput) => {
    const epNum = epInput.episodeNumber;
    const existingEp = seriesEntry!.episodes.find(
      (e) => e.seasonNumber === seasonNumber && e.episodeNumber === epNum
    );

    if (!existingEp) {
      // Mark as watched (New)
      seriesEntry!.episodes.push({
        seasonNumber,
        episodeNumber: epNum,
        watchedAt: now,
        // @ts-ignore
        count: 1,
      });
      madeChanges = true;
    } else if (increment) {
      // Rewatch Mode: Increment count
      // @ts-ignore
      existingEp.count = (existingEp.count || 1) + 1;
      existingEp.watchedAt = now;
      madeChanges = true;
    }
  });

  if (madeChanges) {
    // Check completion after season mark
    await checkSeriesCompletion(seriesId, seriesEntry);

    user.markModified("seriesWatched");
    await user.save();

    const enrichedSeries = await getEnrichedSeriesWatched(id, seriesId);

    io.to(String(id)).emit("series-season-marked", {
      seriesId,
      series: enrichedSeries,
    });
  }

  return res.json({ seriesWatched: user.seriesWatched });
}

// POST /api/user/series/mark-all-watched
// Body: { seriesId: string, increment?: boolean}
export async function markAllEpisodesWatched(req: Request, res: Response) {
  const { id } = req;
  const { seriesId, increment } = req.body;

  if (!isId(seriesId)) return res.status(400).json({ message: "Invalid series" });

  const user = await User.findById(id);
  if (!user) return res.status(404).json({ message: "User not found" });

  // Cache series metadata
  await ensureMediaInCache(seriesId);

  // 1. Fetch Authoritative Seasons List
  let targetSeasons: { seasonNumber: number; episodeCount: number }[] = [];
  try {
    // If the client sends seasons, use that info to speed up!
    if (
      req.body.seasons &&
      Array.isArray(req.body.seasons) &&
      req.body.seasons.length > 0
    ) {
      // client-provided: keep only sane numbers so a huge episodeCount cannot exhaust memory
      targetSeasons = req.body.seasons
        .slice(0, 100)
        .filter((x: any) => isPosInt(x?.seasonNumber) && x.seasonNumber > 0 && isPosInt(x?.episodeCount))
        .map((x: any) => ({
          seasonNumber: x.seasonNumber,
          episodeCount: Math.min(x.episodeCount, 500),
        }));
    } else {
      const sourceSeasons = await getSeriesSeasonsInternal(seriesId);
      // Map to basic number structure
      const mappedSeasons = sourceSeasons
        .map((s: any) => ({
          seasonNumber: Number(s.season) || 0,
        }))
        .filter((s: { seasonNumber: number }) => s.seasonNumber > 0);

      // 2. Fetch Episodes count for EACH season
      // Sequential fetching to avoid rate limits
      for (const season of mappedSeasons) {
        try {
          const eps = await getSeasonEpisodesInternal(
            seriesId,
            String(season.seasonNumber)
          );

          const count = Array.isArray(eps) ? eps.length : 0;

          targetSeasons.push({
            seasonNumber: season.seasonNumber,
            episodeCount: count,
          });
        } catch (e) {
          console.error(e);
        }
      }
    }
  } catch (err) {
    console.error("Error fetching internal seasons source:", err);
    return res
      .status(500)
      .json({ message: "Error fetching series data from source" });
  }

  // CRITICAL FIX: Build episodes array completely separate from Mongoose object
  // This avoids all Mongoose change tracking issues
  const now = new Date();
  const newEpisodes: any[] = [];

  // Get existing episodes if series already tracked
  const existingSeriesEntry = user.seriesWatched.find(
    (s) => s.seriesId === seriesId
  );
  if (existingSeriesEntry && existingSeriesEntry.episodes) {
    // Copy existing episodes
    existingSeriesEntry.episodes.forEach((ep) => {
      newEpisodes.push({
        seasonNumber: ep.seasonNumber,
        episodeNumber: ep.episodeNumber,
        watchedAt: ep.watchedAt,
        count: (ep as any).count || 1,
      });
    });
  }

  // O(1) lookup: the old nested find() was O(episodes^2) on long series
  const byKey = new Map<string, any>(newEpisodes.map((e) => [`${e.seasonNumber}:${e.episodeNumber}`, e]));

  // Add new episodes
  let episodesAdded = 0;
  if (Array.isArray(targetSeasons)) {
    targetSeasons.forEach(
      (season: { seasonNumber: number; episodeCount: number }) => {
        if (season.episodeCount <= 0) return;

        for (let ep = 1; ep <= season.episodeCount; ep++) {
          const key = `${season.seasonNumber}:${ep}`;
          const existingEp = byKey.get(key);

          if (!existingEp) {
            const created = {
              seasonNumber: season.seasonNumber,
              episodeNumber: ep,
              watchedAt: now,
              count: 1,
            };
            newEpisodes.push(created);
            byKey.set(key, created);
            episodesAdded++;
          } else if (increment) {
            existingEp.count = (existingEp.count || 1) + 1;
            existingEp.watchedAt = now;
          }
        }
      }
    );
  }

  // Now rebuild the ENTIRE seriesWatched array from scratch
  const newSeriesWatched = user.seriesWatched
    .filter((s) => s.seriesId !== seriesId)
    .map((s) => ({
      seriesId: s.seriesId,
      isCompleted: s.isCompleted || false,
      episodes: s.episodes.map((e) => ({
        seasonNumber: e.seasonNumber,
        episodeNumber: e.episodeNumber,
        watchedAt: e.watchedAt,
        count: (e as any).count || 1,
      })),
    }));

  // Add our modified series
  newSeriesWatched.push({
    seriesId,
    isCompleted: true,
    episodes: newEpisodes,
  });

  // Replace entire array
  user.seriesWatched = newSeriesWatched as any;
  user.markModified("seriesWatched");

  try {
    await user.save();
  } catch (error) {
    console.error("[MarkAll] Error saving user seriesWatched:", error);
    return res.status(500).json({ message: "Error saving progress" });
  }

  const enrichedSeries = await getEnrichedSeriesWatched(id, seriesId);

  io.to(String(id)).emit("series-marked-watched", {
    seriesId,
    series: enrichedSeries,
  });

  return res.json({ seriesWatched: user.seriesWatched });
}

// GET /api/user/series/:id/progress
export async function getSeriesProgress(req: Request, res: Response) {
  const userId = req.id;
  const { id: seriesId } = req.params;

  if (!isId(seriesId)) return res.status(400).json({ message: "Invalid series" });

  const user = await User.findById(userId);
  if (!user) return res.status(404).json({ message: "User not found" });

  const seriesEntry = user.seriesWatched.find((s) => s.seriesId === seriesId);

  if (!seriesEntry) {
    return res.json({
      seriesId,
      episodes: [],
      totalWatched: 0,
    });
  }

  return res.json({
    seriesId,
    episodes: seriesEntry.episodes,
    totalWatched: seriesEntry.episodes.length,
    isCompleted: (seriesEntry as any).isCompleted || false,
  });
}

// POST /api/user/series/completed
// Body: { seriesId: string, isCompleted: boolean }
export async function toggleSeriesCompleted(req: Request, res: Response) {
  const { id } = req;
  const { seriesId, isCompleted } = req.body;

  if (!isId(seriesId) || typeof isCompleted !== "boolean") {
    return res.status(400).json({ message: "Invalid request" });
  }

  const user = await User.findById(id);
  if (!user) return res.status(404).json({ message: "User not found" });

  // Cache series metadata
  if (isCompleted) {
    await ensureMediaInCache(seriesId);
  }

  let seriesEntry = user.seriesWatched.find((s) => s.seriesId === seriesId);

  if (!seriesEntry) {
    if (isCompleted) {
      // Create empty entry if marking as completed without episodes (unlikely but safe)
      seriesEntry = { seriesId, episodes: [] };
      user.seriesWatched.push(seriesEntry);
      seriesEntry = user.seriesWatched[user.seriesWatched.length - 1]; // subdoc, not the plain object
    } else {
      return res.json({ seriesWatched: user.seriesWatched });
    }
  }

  (seriesEntry as any).isCompleted = isCompleted;

  // If marking as not completed and no episodes, remove entry
  if (!isCompleted && seriesEntry.episodes.length === 0) {
    user.seriesWatched = user.seriesWatched.filter(
      (s) => s.seriesId !== seriesId
    );
  }

  user.markModified("seriesWatched");
  await user.save();

  io.to(String(id)).emit("series-completed-toggled", {
    seriesId,
    isCompleted,
    seriesWatched: user.seriesWatched,
  });

  return res.json({ seriesWatched: user.seriesWatched });
}
// POST /api/user/series/reset
// Body: { seriesId: string }
export async function resetSeriesWatched(req: Request, res: Response) {
  const { id } = req;
  const { seriesId } = req.body;

  if (!isId(seriesId)) return res.status(400).json({ message: "Invalid series" });

  const user = await User.findById(id);
  if (!user) return res.status(404).json({ message: "User not found" });

  const seriesIndex = user.seriesWatched.findIndex(
    (s) => s.seriesId === seriesId
  );

  if (seriesIndex > -1) {
    const seriesEntry = user.seriesWatched[seriesIndex];

    // Iterate all episodes and decrement
    if (seriesEntry.episodes) {
      for (let i = seriesEntry.episodes.length - 1; i >= 0; i--) {
        const ep = seriesEntry.episodes[i] as any;
        if (ep.count && ep.count > 1) {
          ep.count -= 1;
          // You might want to remove one watchedAt timestamp if you track multiple
          // But currently schema might just be single watchedAt or array.
          // Assuming array from previous context, but let's check schema.
          // If unsure, we just decrement count.
        } else {
          // Count is 1 or undefined, remove episode
          seriesEntry.episodes.splice(i, 1);
        }
      }
    }

    if (seriesEntry.episodes.length === 0) {
      user.seriesWatched.splice(seriesIndex, 1);
    } else {
      // If still has episodes, unmark isCompleted just in case
      (seriesEntry as any).isCompleted = false;
    }
  }

  user.markModified("seriesWatched");
  await user.save();

  io.to(String(id)).emit("series-marked-watched", {
    seriesId,
    seriesWatched: user.seriesWatched,
  });

  io.to(String(id)).emit("series-completed-toggled", {
    seriesId,
    isCompleted: false,
    seriesWatched: user.seriesWatched,
  });

  return res.json({ seriesWatched: user.seriesWatched });
}
