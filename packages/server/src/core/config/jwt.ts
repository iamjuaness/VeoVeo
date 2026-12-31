import jwt from 'jsonwebtoken';
import { randomUUID, createHash } from 'node:crypto';

// refresh tokens are stored hashed: a DB leak does not leak usable sessions
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

function getSecrets() {
  if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is required in production');
  }
  const JWT_SECRET = process.env.JWT_SECRET || 'fallback_development_secret';
  const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || JWT_SECRET;
  return { JWT_SECRET, JWT_REFRESH_SECRET };
}

export function signAccessToken(user: { id: string; name: string; email: string; avatar: string }) {
  const { JWT_SECRET } = getSecrets();
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      typ: "access",
    },
    JWT_SECRET,
    { expiresIn: "15m" }
  );
}

export function signRefreshToken(userId: string) {
  const { JWT_REFRESH_SECRET } = getSecrets();
  return jwt.sign(
    { id: userId, jti: randomUUID(), typ: "refresh" },
    JWT_REFRESH_SECRET,
    { expiresIn: "7d" }
  );
}

export function verifyToken(token: string): any {
  const { JWT_SECRET } = getSecrets();
  const decoded = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload;
  // The two secrets can be equal, thus the claim is the only separation.
  // Access tokens issued before the claim have an email. Refresh tokens never have one.
  if (decoded.typ !== "access" && (decoded.typ || !decoded.email)) {
    throw new Error("Not an access token");
  }
  return decoded;
}

export function verifyRefreshToken(token: string): any {
  const { JWT_REFRESH_SECRET } = getSecrets();
  return jwt.verify(token, JWT_REFRESH_SECRET);
}
