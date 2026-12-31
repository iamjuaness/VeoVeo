import { Request, Response } from "express";
import mongoose from "mongoose";
import User from "../users/user.model.js";
import MediaCacheModel from "../media/media.model.js";
import { io } from "../../app.js";
import { ensureMediaInCache, enrichMediaList, refreshStaleInBackground } from "../media/media.service.js";

// Función helper para obtener película enriquecida por ID
async function getEnrichedWatchedMovie(
  userId: string | undefined,
  movieId: string
) {
  const [result] = await User.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(userId) } },
    { $unwind: { path: "$moviesWatched", preserveNullAndEmptyArrays: true } },
    { $match: { "moviesWatched.movieId": movieId } },
    {
      $lookup: {
        from: MediaCacheModel.collection.name,
        localField: "moviesWatched.movieId",
        foreignField: "id",
        as: "watchedDetails",
      },
    },
    {
      $addFields: {
        movieDetail: { $arrayElemAt: ["$watchedDetails", 0] },
      },
    },
    {
      $project: {
        id: "$moviesWatched.movieId",
        movieId: "$moviesWatched.movieId",
        count: "$moviesWatched.count",
        duration: {
          $cond: [
            { $gt: [{ $ifNull: ["$movieDetail.duration", 0] }, 0] },
            "$movieDetail.duration",
            "$moviesWatched.duration",
          ],
        },
        watchedAt: "$moviesWatched.watchedAt",
        type: { $ifNull: ["$movieDetail.type", "movie"] },
        title: { $ifNull: ["$movieDetail.title", "Unknown Title"] },
        year: "$movieDetail.year",
        genres: { $ifNull: ["$movieDetail.genres", []] },
        rating: "$movieDetail.rating",
        description: { $ifNull: ["$movieDetail.description", ""] },
        poster: { $ifNull: ["$movieDetail.poster", ""] },
        backdrop: { $ifNull: ["$movieDetail.backdrop", ""] },
        lastUpdated: "$movieDetail.lastUpdated",
      },
    },
  ]);

  return result || null;
}

// Función para watchLater (más simple, solo cache)
async function getEnrichedWatchLaterMovie(movieId: string) {
  const media = await MediaCacheModel.findOne({ id: movieId });
  if (!media) return null;

  return {
    id: media.id,
    movieId: media.id,
    watchLater: true,
    type: media.type as "movie" | "tvSeries" | "tvMiniSeries",
    duration: media.duration,
    title: media.title,
    year: media.year,
    genres: media.genres,
    rating: media.rating,
    description: media.description,
    poster: media.poster,
    backdrop: media.backdrop,
    lastUpdated: media.lastUpdated,
  };
}

export async function addOrIncrementWatched(req: Request, res: Response) {
  const { id } = req;
  const { movieId, watchedAt } = req.body;
  const duration = typeof req.body.duration === "number" ? req.body.duration : 0;

  if (
    typeof movieId !== "string" ||
    !movieId ||
    !(duration >= 0) ||
    (watchedAt !== undefined &&
      (!Array.isArray(watchedAt) || watchedAt.some((d: unknown) => typeof d !== "string")))
  ) {
    return res.status(400).json({ message: "Invalid movie" });
  }

  const user = await User.findById(id).select("moviesWatched");
  if (!user) return res.status(404).json({ message: "User not found" });

  // Cache movie metadata on-demand
  await ensureMediaInCache(movieId);

  const found = user.moviesWatched.find((item) => item.movieId === movieId);
  const dates: string[] = [...new Set<string>(watchedAt ?? [])];
  let newMovieData;

  if (found) {
    // count only dates not seen before, so a retried request does not inflate the count
    const known = new Set(found.watchedAt || []);
    const fresh = dates.filter((d) => !known.has(d));
    found.count += watchedAt ? fresh.length : 1;
    if (fresh.length > 0) {
      found.watchedAt = [...known, ...fresh].sort();
    }
  } else {
    user.moviesWatched.push({
      movieId,
      count: dates.length || 1,
      duration,
      watchedAt: dates,
    });
  }
  await user.save();

  newMovieData = await getEnrichedWatchedMovie(id, movieId);

  io.to(String(id)).emit("movies-watched", {
    type: "add",
    data: newMovieData,
  });

  return res.json({ moviesWatched: user.moviesWatched });
}

// POST /api/user/movies/reset
// POST /api/user/movies/reset
export async function resetWatched(req: Request, res: Response) {
  const { id } = req;
  const { movieId } = req.body;

  if (typeof movieId !== "string" || !movieId) {
    return res.status(400).json({ message: "Invalid movie" });
  }

  const user = await User.findById(id).select("moviesWatched");
  if (!user) return res.status(404).json({ message: "User not found" });

  const movieIndex = user.moviesWatched.findIndex((m) => m.movieId === movieId);

  if (movieIndex > -1) {
    const movieEntry = user.moviesWatched[movieIndex];
    if (movieEntry.count && movieEntry.count > 1) {
      // Decrement count
      movieEntry.count -= 1;
      // Remove the last watched date
      if (movieEntry.watchedAt && movieEntry.watchedAt.length > 0) {
        movieEntry.watchedAt.pop();
      }
    } else {
      // Remove completely if count is 1 or 0
      user.moviesWatched.splice(movieIndex, 1);
    }
  }

  await user.save();

  io.to(String(id)).emit("movie-watched-updated", {
    moviesWatched: user.moviesWatched,
  });

  return res.json({ moviesWatched: user.moviesWatched });
}

// POST /api/user/movies/watch-later
// Body: { movieId: string }
export async function toggleWatchLater(req: Request, res: Response) {
  const { id } = req;
  const { movieId } = req.body;

  if (typeof movieId !== "string" || !movieId) {
    return res.status(400).json({ message: "Invalid movie" });
  }

  const user = await User.findById(id).select("watchLater");
  if (!user) return res.status(404).json({ message: "User not found" });

  let newWatchLaterData;
  let isAdding = false;

  if (user.watchLater.includes(movieId)) {
    user.watchLater = user.watchLater.filter((id) => id !== movieId);
  } else {
    await ensureMediaInCache(movieId);
    user.watchLater.push(movieId);
    isAdding = true;

    newWatchLaterData = await getEnrichedWatchLaterMovie(movieId);
  }
  await user.save();

  io.to(String(id)).emit("watch-later-toggled", {
    movieId,
    watchLater: user.watchLater,
    newMovie: isAdding ? newWatchLaterData : null,
  });
  return res.json({ watchLater: user.watchLater });
}

export async function getUserMovieStatus(req: Request, res: Response) {
  const { id } = req;

  // Two indexed queries ($in on MediaCache.id) instead of one $lookup per watched movie
  const user = await User.findById(id).select("moviesWatched watchLater").lean();
  if (!user) return res.status(404).json({ message: "User not found" });

  const watched = user.moviesWatched ?? [];
  const later = user.watchLater ?? [];
  const ids = [...new Set([...watched.map((m) => m.movieId), ...later])];
  const metas = await MediaCacheModel.find({ id: { $in: ids } })
    .select("id type title year genres rating description poster backdrop duration lastUpdated")
    .lean();
  const byId = new Map(metas.map((m) => [m.id, m]));
  refreshStaleInBackground(ids, byId);

  const meta = (m: any, fallbackType: string) => ({
    type: m?.type ?? fallbackType,
    title: m?.title ?? "Unknown Title",
    year: m?.year,
    genres: m?.genres ?? [],
    rating: m?.rating,
    description: m?.description ?? "",
    poster: m?.poster ?? "",
    backdrop: m?.backdrop ?? "",
    lastUpdated: m?.lastUpdated,
  });

  const moviesWatched = watched.map((w) => {
    const m = byId.get(w.movieId);
    return {
      id: w.movieId,
      movieId: w.movieId,
      count: w.count,
      // cached runtime wins; the value stored when marking is the fallback
      duration: m?.duration && m.duration > 0 ? m.duration : w.duration,
      watchedAt: w.watchedAt,
      ...meta(m, "movie"),
    };
  });

  // only titles present in the cache, like the old $lookup did
  const watchLater = later
    .filter((wid) => byId.has(wid))
    .map((wid) => {
      const m = byId.get(wid)!;
      return { id: wid, movieId: wid, watchLater: true, duration: m.duration, ...meta(m, "movie") };
    });

  res.json({
    moviesWatched,
    watchLater,
    stats: { watchedCount: moviesWatched.length, watchLaterCount: watchLater.length },
  });
}
