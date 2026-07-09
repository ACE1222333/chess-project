import { pingDatabase } from "../config/db.js";

/**
 * Health-check handler. Reports that the API is up and whether MySQL is
 * currently reachable. Useful for a quick "is everything wired up?" check.
 */
export async function getHealth(req, res) {
  const dbConnected = await pingDatabase();
  res.json({
    status: "ok",
    service: "chess-platform-server",
    dbConnected,
    timestamp: new Date().toISOString(),
  });
}
