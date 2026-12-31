import { Request, Response } from "express";
import CustomListModel from "./list.model.js";
import UserModel from "../users/user.model.js";
import crypto from "node:crypto";
import mongoose from "mongoose";
import MediaCacheModel from "../media/media.model.js";
import { refreshMediaCache, refreshStaleInBackground } from "../media/media.service.js";

const MAX_ITEMS = 500;
// shortcut: uncached titles are fetched synchronously at most this many per request; the rest show up on later visits
const MAX_FETCH = 20;

// Adds runtime (seconds) to each item and a fresh poster from the media cache; stale entries refresh in background
async function withDurations(obj: any) {
  const ids: string[] = [...new Set<string>(obj.items.map((it: any) => it.mediaId))];
  const fields = { id: 1, duration: 1, poster: 1, lastUpdated: 1 };
  let docs = await MediaCacheModel.find({ id: { $in: ids } }, fields).lean();
  const have = new Set(docs.map((d) => d.id));
  const missing = ids.filter((id) => !have.has(id)).slice(0, MAX_FETCH);
  if (missing.length && (await refreshMediaCache(missing).catch(() => 0))) {
    docs = docs.concat(await MediaCacheModel.find({ id: { $in: missing } }, fields).lean());
  }
  const meta = new Map(docs.map((d) => [d.id, d]));
  refreshStaleInBackground(ids, meta);
  obj.items = obj.items.map((it: any) => {
    const m = meta.get(it.mediaId);
    return { ...it, duration: m?.duration || 0, mediaPoster: m?.poster || it.mediaPoster || undefined };
  });
  return obj;
}

// Returns a clean items array or null when the input is malformed
function cleanItems(items: unknown) {
  if (items === undefined) return [];
  if (!Array.isArray(items) || items.length > MAX_ITEMS) return null;
  const out = [];
  for (const it of items) {
    if (
      typeof it?.mediaId !== "string" || !it.mediaId || it.mediaId.length > 32 ||
      !["movie", "series"].includes(it.mediaType) ||
      [it.mediaTitle, it.mediaPoster].some((v) => v !== undefined && v !== null && (typeof v !== "string" || v.length > 500))
    ) return null;
    out.push({ mediaId: it.mediaId, mediaType: it.mediaType, mediaTitle: it.mediaTitle, mediaPoster: it.mediaPoster, addedAt: isNaN(Date.parse(it.addedAt)) ? undefined : it.addedAt });
  }
  return out;
}

const validText = (title: unknown, description: unknown, isPublic: unknown) =>
  (title === undefined || (typeof title === "string" && title.trim().length > 0 && title.length <= 100)) &&
  (description === undefined || description === null || (typeof description === "string" && description.length <= 1000)) &&
  (isPublic === undefined || typeof isPublic === "boolean");

const badId = (id: string) => !mongoose.isValidObjectId(id);

// shareToken is a secret: only the owner receives it
const present = (list: any, isOwner: boolean) => {
  const obj = list.toObject ? list.toObject() : { ...list };
  if (!isOwner) delete obj.shareToken;
  return obj;
};

export const createList = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).id;
    const { title, description, items, isPublic } = req.body;

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ message: "Title is required" });
    }
    const cleaned = cleanItems(items);
    if (!validText(title, description, isPublic) || !cleaned) {
      return res.status(400).json({ message: "Invalid list data" });
    }

    const user = await UserModel.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const newList = new CustomListModel({
      userId,
      userName: user.name,
      userAvatar: user.selectedAvatar,
      title: title.trim(),
      description,
      items: cleaned,
      isPublic: isPublic !== undefined ? isPublic : true,
      likes: [],
    });

    await newList.save();
    res.status(201).json(present(newList, true));
  } catch (error) {
    console.error("Error in createList:", error);
    res.status(500).json({ message: "Error creating list" });
  }
};

export const getMyLists = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).id;
    const lists = await CustomListModel.find({ userId }).sort({ updatedAt: -1 });
    res.json(lists.map((l) => present(l, true)));
  } catch (error) {
    console.error("Error in getMyLists:", error);
    res.status(500).json({ message: "Error fetching your lists" });
  }
};

export const getPublicLists = async (req: Request, res: Response) => {
  try {
    const lists = await CustomListModel.find({ isPublic: true })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    res.json(lists.map((l) => present(l, false)));
  } catch (error) {
    console.error("Error in getPublicLists:", error);
    res.status(500).json({ message: "Error fetching public lists" });
  }
};

export const getListById = async (req: Request, res: Response) => {
  try {
    const { listId } = req.params;
    const { token } = req.query as { token?: string };
    const currentUserId = (req as any).id as string | undefined;

    if (badId(listId)) return res.status(404).json({ message: "List not found" });
    const list = await CustomListModel.findById(listId);

    if (!list) return res.status(404).json({ message: "List not found" });

    const isOwner = Boolean(currentUserId) && list.userId.toString() === currentUserId;
    const hasValidShareToken = Boolean(token) && Boolean(list.shareToken) && token === list.shareToken;

    if (!list.isPublic && !isOwner && !hasValidShareToken) {
      return res.status(403).json({ message: "Private list" });
    }

    res.json(await withDurations(present(list, isOwner)));
  } catch (error) {
    console.error("Error in getListById:", error);
    res.status(500).json({ message: "Error fetching list" });
  }
};

export const generateShareLink = async (req: Request, res: Response) => {
  try {
    const { listId } = req.params;
    const userId = (req as any).id;

    if (badId(listId)) return res.status(404).json({ message: "List not found" });
    const list = await CustomListModel.findById(listId);
    if (!list) return res.status(404).json({ message: "List not found" });

    if (list.userId.toString() !== userId) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    if (!list.shareToken) {
      list.shareToken = crypto.randomBytes(16).toString("hex");
      await list.save();
    }

    res.json({ shareToken: list.shareToken });
  } catch (error) {
    console.error("Error in generateShareLink:", error);
    res.status(500).json({ message: "Error generating share link" });
  }
};

export const updateList = async (req: Request, res: Response) => {
  try {
    const { listId } = req.params;
    const userId = (req as any).id;
    const { title, description, items, isPublic } = req.body;

    if (badId(listId)) return res.status(404).json({ message: "List not found" });
    const list = await CustomListModel.findById(listId);
    if (!list) return res.status(404).json({ message: "List not found" });

    if (list.userId.toString() !== userId) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    const cleaned = items === undefined ? undefined : cleanItems(items);
    if (!validText(title, description, isPublic) || cleaned === null) {
      return res.status(400).json({ message: "Invalid list data" });
    }

    if (title) list.title = title.trim();
    if (description !== undefined) list.description = description;
    if (cleaned) list.items = cleaned as any;
    // A change from public to private revokes the shared link.
    if (list.isPublic && isPublic === false) list.shareToken = undefined;
    if (isPublic !== undefined) list.isPublic = isPublic;

    await list.save();
    res.json(present(list, true));
  } catch (error) {
    console.error("Error in updateList:", error);
    res.status(500).json({ message: "Error updating list" });
  }
};

export const deleteList = async (req: Request, res: Response) => {
  try {
    const { listId } = req.params;
    const userId = (req as any).id;

    if (badId(listId)) return res.status(404).json({ message: "List not found" });
    const list = await CustomListModel.findById(listId);
    if (!list) return res.status(404).json({ message: "List not found" });

    if (list.userId.toString() !== userId) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    await CustomListModel.findByIdAndDelete(listId);
    res.json({ message: "List deleted" });
  } catch (error) {
    console.error("Error in deleteList:", error);
    res.status(500).json({ message: "Error deleting list" });
  }
};

export const toggleLikeList = async (req: Request, res: Response) => {
  try {
    const { listId } = req.params;
    const userId = (req as any).id;

    if (badId(listId)) return res.status(404).json({ message: "List not found" });
    const list = await CustomListModel.findById(listId);
    if (!list) return res.status(404).json({ message: "List not found" });

    if (!list.isPublic && list.userId.toString() !== userId) {
      return res.status(403).json({ message: "Private list" });
    }

    const likeIndex = list.likes.indexOf(userId);
    if (likeIndex > -1) {
      list.likes.splice(likeIndex, 1);
    } else {
      list.likes.push(userId);
    }

    await list.save();
    res.json({ likesCount: list.likes.length, isLiked: ! (likeIndex > -1) });
  } catch (error) {
    console.error("Error in toggleLikeList:", error);
    res.status(500).json({ message: "Error toggling like" });
  }
};
