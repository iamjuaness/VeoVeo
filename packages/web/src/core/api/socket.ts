import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "../../shared/utils/urls";

// One Socket.IO connection shared by every context (movies, series, social).
// io() opens a new connection per call on the same namespace, so contexts must not call it themselves.
let socket: Socket | null = null;
let users = 0;

/** Returns the shared socket, connecting on first use. Pair every call with releaseSocket(). */
export function acquireSocket(): Socket {
  if (!socket) {
    // the server joins the user's room from the token, no "join" event needed
    socket = io(API_BASE_URL, { auth: (cb) => cb({ token: localStorage.getItem("accessToken") }) });
    socket.on("connect_error", (err) => console.error("Error de conexión en socket:", err.message));
  }
  users++;
  return socket;
}

/** Drops one user; the connection closes when nobody needs it (e.g. on logout). */
export function releaseSocket() {
  users = Math.max(0, users - 1);
  if (users === 0 && socket) {
    socket.disconnect();
    socket = null;
  }
}
