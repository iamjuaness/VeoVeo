import { Request, Response, NextFunction } from "express";

/**
 * Minimal in-memory fixed-window limiter, per IP.
 * shortcut: state is per-process and resets on restart, use express-rate-limit + Redis when running several instances.
 */
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; reset: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = req.ip ?? "unknown";
    let entry = hits.get(key);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
      // drop expired entries so the map cannot grow forever
      if (hits.size > 10000) {
        for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
      }
    }
    entry.count++;
    if (entry.count > max) {
      res.setHeader("Retry-After", String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).json({ message: "Too many requests" });
    }
    next();
  };
}
