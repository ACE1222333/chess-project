import { io } from "socket.io-client";

/**
 * Single shared Socket.IO connection for the whole app.
 *
 * Connects same-origin (Vite proxies /socket.io to the backend in dev), so the
 * httpOnly auth cookie is sent automatically during the handshake. We keep one
 * connection alive across route changes so a navigation doesn't drop the game.
 */
let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io({
      withCredentials: true,
      autoConnect: true,
      transports: ["websocket", "polling"],
    });
  }
  return socket;
}
