import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import User from "../users/user.model.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} from "../../core/config/jwt.js";

const MAX_SESSIONS = 5;

const tokensFor = (user: any) => ({
  accessToken: signAccessToken({ id: String(user._id), email: user.email, name: user.name, avatar: user.selectedAvatar }),
  refreshToken: signRefreshToken(String(user._id)),
});

// one entry per device; the oldest session is dropped past MAX_SESSIONS
const addSession = (userId: unknown, refreshToken: string) =>
  User.updateOne(
    { _id: userId },
    { $push: { refreshTokens: { $each: [hashToken(refreshToken)], $slice: -MAX_SESSIONS } } },
  );

export async function register(req: Request, res: Response) {
  const { name, email, password, passwordConfirm, selectedAvatar } = req.body;

  try {
    if (password !== passwordConfirm) {
      return res.status(400).json({ message: "Passwords do not match" });
    }
    const existing = await User.findOne({ email });
    if (existing) return res.status(409).json({ message: "Email already registered" });

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashed, selectedAvatar });

    const { accessToken, refreshToken } = tokensFor(user);
    await addSession(user._id, refreshToken);

    return res.status(201).json({
      message: "User created!",
      accessToken,
      refreshToken,
      name: user.name,
      email: user.email,
      id: user._id,
      avatar: user.selectedAvatar
    });
  } catch (error: any) {
    // unique index: two simultaneous registrations with the same email
    if (error?.code === 11000) return res.status(409).json({ message: "Email already registered" });
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ message: "Invalid credentials" });

    const { accessToken, refreshToken } = tokensFor(user);
    await addSession(user._id, refreshToken);

    return res.json({
      accessToken,
      refreshToken,
      name: user.name,
      email: user.email,
      id: user._id,
      avatar: user.selectedAvatar
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
}

export async function refresh(req: Request, res: Response) {
  const { refreshToken } = req.body;
  if (!refreshToken || typeof refreshToken !== "string") {
    return res.status(400).json({ message: "Refresh token is required" });
  }

  try {
    const decoded = verifyRefreshToken(refreshToken);
    const user = await User.findById(decoded.id);
    if (!user) return res.status(403).json({ message: "Invalid refresh token" });

    const oldHash = hashToken(refreshToken);
    const isSession = (user.refreshTokens ?? []).includes(oldHash);
    const isLegacy = !isSession && user.refreshToken === refreshToken;
    if (!isSession && !isLegacy) {
      return res.status(403).json({ message: "Invalid refresh token" });
    }

    // Rotation. The filter makes it atomic: of two parallel refreshes with the same token only one wins.
    const { accessToken, refreshToken: newRefreshToken } = tokensFor(user);
    const newHash = hashToken(newRefreshToken);
    const result = isSession
      ? await User.updateOne(
          { _id: user._id, refreshTokens: oldHash },
          { $set: { "refreshTokens.$": newHash } },
        )
      : await User.updateOne(
          { _id: user._id, refreshToken },
          { $unset: { refreshToken: 1 }, $push: { refreshTokens: { $each: [newHash], $slice: -MAX_SESSIONS } } },
        );
    if (!result.modifiedCount) return res.status(403).json({ message: "Invalid refresh token" });

    return res.json({ accessToken, refreshToken: newRefreshToken });
  } catch (error) {
    console.error("Error en refresh token:", error);
    return res.status(403).json({ message: "Invalid or expired refresh token" });
  }
}

// Revokes only the session that sends its refresh token (other devices stay logged in).
// Public on purpose: the access token is often already expired when the user logs out.
export async function logout(req: Request, res: Response) {
  const { refreshToken } = req.body ?? {};
  if (typeof refreshToken !== "string" || !refreshToken) return res.json({ message: "Logged out" });
  try {
    const decoded = verifyRefreshToken(refreshToken);
    await User.updateOne({ _id: decoded.id }, { $pull: { refreshTokens: hashToken(refreshToken) } });
  } catch {
    // invalid or expired token: nothing to revoke
  }
  return res.json({ message: "Logged out" });
}

// Changes the password knowing the current one (no email flow). Every other session is
// revoked and this device gets a fresh pair of tokens so it stays logged in.
export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = req.body;
  try {
    const user = await User.findById(req.id).select("password email name selectedAvatar");
    if (!user) return res.status(404).json({ message: "User not found" });

    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) return res.status(400).json({ message: "La contraseña actual no es correcta" });

    const tokens = tokensFor(user);
    await User.updateOne(
      { _id: user._id },
      {
        $set: { password: await bcrypt.hash(newPassword, 10), refreshTokens: [hashToken(tokens.refreshToken)] },
        $unset: { refreshToken: 1 },
      },
    );
    return res.json({ message: "Password updated", ...tokens });
  } catch (error) {
    console.error("Error changing password:", error);
    return res.status(500).json({ message: "Server error" });
  }
}
