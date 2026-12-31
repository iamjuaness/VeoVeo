import UserModel from "../users/user.model.js";
import { Request, Response } from "express";
import bcrypt from "bcryptjs";

/**
 * Obtiene el contador de veces que el usuario vio una película en particular.
 * @param userId string - ID del usuario
 * @param movieId string - ID de la película
 * @returns number (contador) o 0 si no existe
 */
export async function getWatchCount(
  userId: string,
  movieId: string
): Promise<number> {
  const user = await UserModel.findById(userId, { moviesWatched: 1 }).lean();

  if (!user || !user.moviesWatched) return 0;

  const watchedMovie = user.moviesWatched.find((mw) => mw.movieId === movieId);
  return watchedMovie ? watchedMovie.count : 0;
}

/**
 * Verifica si una película está en la lista watchLater del usuario.
 * @param userId string - ID del usuario
 * @param movieId string - ID de la película
 * @returns boolean
 */
export async function isInWatchLater(
  userId: string,
  movieId: string
): Promise<boolean> {
  const user = await UserModel.findById(userId, { watchLater: 1 }).lean();

  if (!user || !user.watchLater) return false;

  return user.watchLater.includes(movieId);
}

// Controlador que usa userId desde middleware (req.user) y movieId de req.params
export async function getMovieWatchCount(req: Request, res: Response) {
  try {
    const { id } = req;
    const { movieId } = req.params;

    if (!id) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    if (!movieId) {
      return res.status(400).json({ message: "movieId is required" });
    }

    const count = await getWatchCount(id, movieId);
    res.json({ count });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// Controlador que usa userId desde middleware y movieId de req.params
export async function getMovieInWatchLater(req: Request, res: Response) {
  try {
    const { id } = req;
    const { movieId } = req.params;

    if (!id) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    if (!movieId) {
      return res.status(400).json({ message: "movieId is required" });
    }

    const inList = await isInWatchLater(id, movieId);
    res.json({ inWatchLater: inList });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

const escapeRegex = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function searchUsers(req: Request, res: Response) {
  try {
    const { q } = req.query;
    if (!q || typeof q !== "string") {
      return res.status(400).json({ message: "Search query is required" });
    }

    const users = await UserModel.find(
      {
        $or: [
          { name: { $regex: escapeRegex(q.slice(0, 50)), $options: "i" } },
          { email: q.trim().toLowerCase() },
        ],
        _id: { $ne: req.id }, // Exclude current user
      },
      { name: 1, selectedAvatar: 1 }
    ).limit(10);

    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

export async function getUserProfile(req: Request, res: Response) {
  try {
    const { id } = req;
    if (!id) return res.status(401).json({ message: "Unauthorized" });

    const user = await UserModel.findById(id)
      .select("-password -refreshToken -refreshTokens")
      .lean();
    if (!user) return res.status(404).json({ message: "User not found" });

    res.json({
      ...user,
      id: String(user._id),
      avatar: user.selectedAvatar,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

export async function updateUserProfile(req: Request, res: Response) {
  try {
    const { id } = req;
    const { name, email, bio, selectedAvatar, currentPassword } = req.body;

    if (!id) return res.status(401).json({ message: "Unauthorized" });

    const update: any = {};
    if (name) {
      if (typeof name !== "string" || name.length > 50) {
        return res.status(400).json({ message: "Invalid name" });
      }
      update.name = name.trim();
    }
    if (email) {
      const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
        return res.status(400).json({ message: "Invalid email" });
      }
      const current = await UserModel.findById(id).select("email password").lean();
      if (!current) return res.status(404).json({ message: "User not found" });
      // a stolen session must not take over the account
      if (normalized !== current.email) {
        if (typeof currentPassword !== "string" || !currentPassword) {
          return res.status(400).json({ message: "Current password is required" });
        }
        if (!(await bcrypt.compare(currentPassword, current.password))) {
          return res.status(403).json({ message: "Wrong password" });
        }
      }
      const taken = await UserModel.exists({ email: normalized, _id: { $ne: id } });
      if (taken) return res.status(409).json({ message: "Email already registered" });
      update.email = normalized;
    }
    if (bio !== undefined) {
      if (typeof bio !== "string" || bio.length > 500) {
        return res.status(400).json({ message: "Invalid bio" });
      }
      update.bio = bio;
    }
    if (selectedAvatar) update.selectedAvatar = String(selectedAvatar);

    const user = await UserModel.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true }
    )
      .select("-password -refreshToken -refreshTokens")
      .lean();
    if (!user) return res.status(404).json({ message: "User not found" });

    res.json({
      ...user,
      id: String(user._id),
      avatar: user.selectedAvatar,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// Whitelist + type check, written as dotted paths so partial updates keep the other keys
function pickSettings(input: any, spec: Record<string, "boolean" | "string">, prefix: string) {
  const out: Record<string, any> = {};
  if (!input || typeof input !== "object") return out;
  for (const [key, type] of Object.entries(spec)) {
    if (typeof input[key] === type) out[`${prefix}.${key}`] = input[key];
  }
  return out;
}

export async function updateUserSettings(req: Request, res: Response) {
  try {
    const { id } = req;
    const {
      notificationPreferences,
      privacyPreferences,
      appearancePreferences,
    } = req.body;

    if (!id) return res.status(401).json({ message: "Unauthorized" });

    const update: any = {
      ...pickSettings(notificationPreferences, { email: "boolean", push: "boolean", weekly: "boolean" }, "notificationPreferences"),
      ...pickSettings(privacyPreferences, { publicProfile: "boolean", showActivity: "boolean", dataAnalytics: "boolean" }, "privacyPreferences"),
      ...pickSettings(appearancePreferences, { theme: "string", language: "string", region: "string" }, "appearancePreferences"),
    };
    if (
      update["appearancePreferences.theme"] &&
      !["light", "dark"].includes(update["appearancePreferences.theme"])
    ) {
      return res.status(400).json({ message: "Invalid theme" });
    }

    const user = await UserModel.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true }
    )
      .select("-password -refreshToken -refreshTokens")
      .lean();
    if (!user) return res.status(404).json({ message: "User not found" });

    res.json({
      ...user,
      id: String(user._id),
      avatar: user.selectedAvatar,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}
