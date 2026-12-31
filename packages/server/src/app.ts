import express from "express";
import cors from "cors";
import compression from "compression";
import helmet from "helmet";
import "dotenv/config";
import authRouter from "./features/auth/auth.routes.js";
import userRouter from "./features/users/user.routes.js";
import imbdRouter from "./features/movies/imdb.routes.js";
import socialRouter from "./features/social/social.routes.js";
import imagesRouter from "./features/images/images.routes.js";
import watchRouter from "./features/watch/watch.routes.js";
import http from "http";
import { Server } from "socket.io";
import type { Request, Response, NextFunction } from "express";
import { verifyToken } from "./core/config/jwt.js";

const app = express();
app.set("trust proxy", 1); // behind Render's proxy: real client IP for rate limiting
export const server = http.createServer(app);
// CORS_ORIGIN="https://a.com,https://b.com" restricts browsers to those sites; unset keeps it open (dev)
const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim()).filter(Boolean)
  : "*";
export const io = new Server(server, {
  cors: { origin: corsOrigin, methods: ["GET", "POST"] },
});
app.use(compression());
app.use(express.json({ limit: "100kb" }));
app.use(cors({ origin: corsOrigin }));
// cross-origin: the web app (other domain) must be able to embed images served by /api/images
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRouter);
app.use("/api/user", userRouter);
app.use("/api/imbd", imbdRouter);
app.use("/api/social", socialRouter);
app.use("/api/images", imagesRouter);
app.use("/api/watch", watchRouter);

// Only authenticated sockets, and only into their own room
io.use((socket, next) => {
  try {
    const decoded = verifyToken(String(socket.handshake.auth?.token ?? ""));
    if (!decoded?.id) return next(new Error("Unauthorized"));
    socket.data.userId = String(decoded.id);
    next();
  } catch {
    next(new Error("Unauthorized"));
  }
});

io.on("connection", (socket) => {
  socket.join(socket.data.userId);
});

app.use((_req: Request, res: Response) => {
  res.status(404).json({ message: "Not found" });
});

// JSON errors instead of Express' HTML default (also catches rejected async handlers in Express 5)
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  if (res.headersSent) return;
  const status = err?.status && err.status >= 400 && err.status < 600 ? err.status : 500;
  res.status(status).json({ message: status === 500 ? "Server error" : err.message });
});

export default app;
