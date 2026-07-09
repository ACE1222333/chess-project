import { verifyToken, AUTH_COOKIE } from "../utils/auth.js";

/**
 * Protects routes: requires a valid JWT in the auth cookie.
 * On success attaches { id, username } to req.user and calls next().
 * On failure responds 401 and stops the request.
 */
export function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) {
    return res.status(401).json({ error: "Not authenticated" });
  }
  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, username: payload.username };
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired session" });
  }
}
