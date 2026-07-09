import pool from "../config/db.js";

/**
 * Data-access layer for the `users` table.
 * These functions run raw parameterized queries (never string-concatenate
 * user input — that's how you get SQL injection).
 */

export async function createUser({ username, email, passwordHash }) {
  const [result] = await pool.execute(
    "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
    [username, email, passwordHash]
  );
  return result.insertId;
}

export async function findByEmail(email) {
  const [rows] = await pool.execute(
    "SELECT * FROM users WHERE email = ? LIMIT 1",
    [email]
  );
  return rows[0] || null;
}

export async function findByUsername(username) {
  const [rows] = await pool.execute(
    "SELECT * FROM users WHERE username = ? LIMIT 1",
    [username]
  );
  return rows[0] || null;
}

export async function findById(id) {
  const [rows] = await pool.execute(
    "SELECT id, username, email, rating, bio, created_at FROM users WHERE id = ? LIMIT 1",
    [id]
  );
  return rows[0] || null;
}

/** Public profile fields (no email) by username. */
export async function findPublicByUsername(username) {
  const [rows] = await pool.execute(
    "SELECT id, username, rating, bio, created_at FROM users WHERE username = ? LIMIT 1",
    [username]
  );
  return rows[0] || null;
}

export async function updateBio(id, bio) {
  await pool.execute("UPDATE users SET bio = ? WHERE id = ?", [bio, id]);
}

/** Win/loss/draw record computed from the games table. */
export async function getRecord(userId) {
  const [rows] = await pool.execute(
    `SELECT
       SUM(CASE WHEN (white_player_id = ? AND result = '1-0')
                  OR (black_player_id = ? AND result = '0-1') THEN 1 ELSE 0 END) AS wins,
       SUM(CASE WHEN (white_player_id = ? AND result = '0-1')
                  OR (black_player_id = ? AND result = '1-0') THEN 1 ELSE 0 END) AS losses,
       SUM(CASE WHEN (white_player_id = ? OR black_player_id = ?) AND result = '1/2-1/2' THEN 1 ELSE 0 END) AS draws
     FROM games
     WHERE white_player_id = ? OR black_player_id = ?`,
    [userId, userId, userId, userId, userId, userId, userId, userId]
  );
  const r = rows[0] || {};
  return { wins: Number(r.wins) || 0, losses: Number(r.losses) || 0, draws: Number(r.draws) || 0 };
}
