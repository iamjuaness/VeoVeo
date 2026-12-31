import { Request, Response } from "express";
import mongoose from "mongoose";
import UserModel from "../users/user.model.js";
import CustomListModel from "./list.model.js";
import MediaCacheModel from "../media/media.model.js";
import { ensureMediaInCache, refreshStaleInBackground } from "../media/media.service.js";

type MediaType = "movie" | "series";
const MEDIA_ID = /^tt\d{5,12}$/;
const MAX_FAVORITES = 4;

const byDateDesc = <T>(key: (x: T) => unknown) => (a: T, b: T) =>
  new Date(key(b) as any).getTime() - new Date(key(a) as any).getTime();

// Metadata comes from MediaCache. Missing titles load in the background for a later request.
async function loadMeta(ids: string[]) {
  const docs = await MediaCacheModel.find(
    { id: { $in: [...new Set(ids)] } },
    { id: 1, title: 1, poster: 1, year: 1, lastUpdated: 1 },
  ).lean();
  const meta = new Map(docs.map((d) => [d.id, d]));
  refreshStaleInBackground(ids, meta);
  return meta;
}
type Meta = Awaited<ReturnType<typeof loadMeta>>;

const summary = (meta: Meta, id: string, type: MediaType) => {
  const m = meta.get(id);
  return { id, type, title: m?.title || "Unknown Title", year: m?.year || undefined, poster: m?.poster || undefined };
};

const review = (meta: Meta, r: any) => {
  const m = meta.get(r.mediaId);
  return {
    mediaId: r.mediaId as string,
    mediaType: r.mediaType as MediaType,
    rating: r.rating as number,
    comment: (r.comment ?? undefined) as string | undefined,
    updatedAt: new Date(r.updatedAt).toISOString(),
    title: m?.title || "Unknown Title",
    poster: m?.poster || undefined,
  };
};

export const getUserProfile = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const viewerId = String(req.id);
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    const user: any = await UserModel.findById(userId)
      .select(
        "name selectedAvatar bio socialLinks friends privacyPreferences favorites reviews moviesWatched " +
          "seriesWatched.seriesId seriesWatched.isCompleted seriesWatched.episodes.watchedAt",
      )
      .lean();
    if (!user) return res.status(404).json({ message: "User not found" });

    const friends: unknown[] = user.friends ?? [];
    const isSelf = String(user._id) === viewerId;
    const isFriend = friends.some((f) => String(f) === viewerId);
    const isPublic = Boolean(user.privacyPreferences?.publicProfile);
    const restricted = !isSelf && !isFriend && !isPublic;
    const base = {
      _id: String(user._id),
      name: user.name,
      selectedAvatar: user.selectedAvatar,
      isSelf,
      isFriend,
      isPublic,
      restricted,
    };
    if (restricted) {
      return res.json({
        ...base,
        stats: { friendsCount: friends.length },
        favorites: [],
        recentlyWatched: [],
        reviews: [],
        lists: [],
      });
    }

    const movies: any[] = user.moviesWatched ?? [];
    const series: any[] = (user.seriesWatched ?? []).filter((s: any) => s.episodes?.length || s.isCompleted);
    const allReviews: any[] = user.reviews ?? [];
    const favorites: any[] = user.favorites ?? [];

    const latest = new Map<string, { id: string; type: MediaType; at: number }>();
    const seen = (id: string, type: MediaType, dates: unknown[]) => {
      for (const d of dates) {
        const at = new Date(d as string).getTime();
        const key = `${type}:${id}`;
        if (at > (latest.get(key)?.at ?? -Infinity)) latest.set(key, { id, type, at });
      }
    };
    if (isSelf || user.privacyPreferences?.showActivity !== false) {
      movies.forEach((m) => seen(m.movieId, "movie", m.watchedAt ?? []));
      series.forEach((s) => seen(s.seriesId, "series", (s.episodes ?? []).map((e: any) => e.watchedAt)));
    }
    const recent = [...latest.values()].sort((a, b) => b.at - a.at).slice(0, 12);
    const newest = [...allReviews].sort(byDateDesc((r: any) => r.updatedAt)).slice(0, isSelf ? undefined : 10);
    const lists: any[] = await CustomListModel.find(isSelf ? { userId } : { userId, isPublic: true })
      .select("title items.mediaId items.mediaPoster")
      .sort({ updatedAt: -1 })
      .lean();

    const meta = await loadMeta([
      ...favorites.map((f) => f.mediaId),
      ...recent.map((r) => r.id),
      ...newest.map((r) => r.mediaId),
      ...lists.flatMap((l) => (l.items ?? []).slice(0, 4).map((i: any) => i.mediaId)),
    ]);

    res.json({
      ...base,
      bio: user.bio,
      socialLinks: user.socialLinks,
      stats: {
        friendsCount: friends.length,
        moviesWatched: movies.length,
        seriesWatched: series.length,
        // movies only: series episodes store no duration
        hoursWatched: Math.round(movies.reduce((t, m) => t + (m.duration || 0) * (m.count || 1), 0) / 3600),
        reviewsCount: allReviews.length,
      },
      favorites: favorites.map((f) => summary(meta, f.mediaId, f.mediaType)),
      recentlyWatched: recent.map((r) => ({ ...summary(meta, r.id, r.type), watchedAt: new Date(r.at).toISOString() })),
      reviews: newest.map((r) => review(meta, r)),
      lists: lists.map((l) => ({
        _id: String(l._id),
        title: l.title,
        itemsCount: (l.items ?? []).length,
        posters: (l.items ?? [])
          .slice(0, 4)
          .map((i: any) => meta.get(i.mediaId)?.poster || i.mediaPoster)
          .filter(Boolean),
      })),
    });
  } catch (error) {
    console.error("Error in getUserProfile:", error);
    res.status(500).json({ message: "Error fetching user profile" });
  }
};

export const saveFavorites = async (req: Request, res: Response) => {
  try {
    const { items } = req.body ?? {};
    if (
      !Array.isArray(items) ||
      items.length > MAX_FAVORITES ||
      items.some(
        (i) => typeof i?.mediaId !== "string" || !MEDIA_ID.test(i.mediaId) || !["movie", "series"].includes(i.mediaType),
      )
    ) {
      return res.status(400).json({ message: "Invalid favorites" });
    }
    const favorites = [
      ...new Map(items.map((i) => [i.mediaId as string, { mediaId: i.mediaId as string, mediaType: i.mediaType as MediaType }])).values(),
    ];

    await Promise.all(favorites.map((f) => ensureMediaInCache(f.mediaId)));
    const user = await UserModel.findByIdAndUpdate(req.id, { $set: { favorites } });
    if (!user) return res.status(404).json({ message: "User not found" });

    const meta = await loadMeta(favorites.map((f) => f.mediaId));
    res.json({ favorites: favorites.map((f) => summary(meta, f.mediaId, f.mediaType)) });
  } catch (error) {
    console.error("Error in saveFavorites:", error);
    res.status(500).json({ message: "Error saving favorites" });
  }
};

export const getActivity = async (req: Request, res: Response) => {
  try {
    const { mediaId } = req.query;
    if (mediaId !== undefined && (typeof mediaId !== "string" || !MEDIA_ID.test(mediaId))) {
      return res.status(400).json({ message: "Invalid mediaId" });
    }
    const me: any = await UserModel.findById(req.id).select("friends").lean();
    if (!me) return res.status(404).json({ message: "User not found" });

    // shortcut: reads all friend reviews in memory, use an aggregation if friend libraries become large
    const friends: any[] = await UserModel.find({ _id: { $in: me.friends ?? [] } })
      .select("name selectedAvatar reviews")
      .lean();
    const newest = friends
      .flatMap((f) =>
        (f.reviews ?? [])
          .filter((r: any) => !mediaId || r.mediaId === mediaId)
          .map((r: any) => ({ r, user: { _id: String(f._id), name: f.name, selectedAvatar: f.selectedAvatar } })),
      )
      .sort(byDateDesc((x) => x.r.updatedAt))
      .slice(0, 30);

    const meta = await loadMeta(newest.map((x) => x.r.mediaId));
    res.json(newest.map((x) => ({ ...review(meta, x.r), user: x.user })));
  } catch (error) {
    console.error("Error in getActivity:", error);
    res.status(500).json({ message: "Error getting activity" });
  }
};
