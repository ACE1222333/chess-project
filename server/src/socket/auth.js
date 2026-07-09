import { verifyToken, AUTH_COOKIE } from "../utils/auth.js";

/** Minimal cookie-header parser (handshake headers, not Express req). */
function parseCookies(header = "") {
  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const idx = part.indexOf("=");
        return [part.slice(0, idx), decodeURIComponent(part.slice(idx + 1))];
      })
  );
}

/**
 * Socket.IO auth middleware. Reads the JWT from the httpOnly cookie sent during
 * the handshake and attaches the user to the socket. Rejects unauthenticated
 * connections — online play requires an account so we can record player IDs.
 */
export function socketAuth(socket, next) {
  try {
    const cookies = parseCookies(socket.handshake.headers.cookie);
    const token = cookies[AUTH_COOKIE];
    if (!token) return next(new Error("unauthorized"));
    const payload = verifyToken(token);
    socket.user = { id: payload.sub, username: payload.username };
    next();
  } catch {
    next(new Error("unauthorized"));
  }
}
