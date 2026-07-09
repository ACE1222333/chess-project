import mysql from "mysql2/promise";

/**
 * Shared MySQL connection pool.
 *
 * A pool (rather than a single connection) lets concurrent requests reuse
 * connections instead of opening a new one each time — important once we have
 * many players hitting the API at once.
 *
 * Note: this only CONFIGURES the pool. It does not connect until the first
 * query, so the server can boot even if MySQL isn't running yet. Use
 * `pingDatabase()` to verify connectivity explicitly.
 */
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "chess_platform",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

/**
 * Attempts a single connection to confirm the DB is reachable.
 * Returns true on success, false on failure (logged, non-fatal).
 */
export async function pingDatabase() {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    return true;
  } catch (err) {
    console.error("[db] Could not reach MySQL:", err?.message || err);
    if (Array.isArray(err?.errors)) {
      for (const e of err.errors) console.error("  →", e?.message || e);
    }
    return false;
  }
}

export default pool;
