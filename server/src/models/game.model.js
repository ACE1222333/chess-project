import pool from "../config/db.js";

/**
 * Persist a finished game. Called once when a game ends (mate/resign/draw/timeout).
 * Player ids may be null in theory, but online games always have both.
 */
export async function saveGame({
  whiteId,
  blackId,
  pgn,
  result, // '1-0' | '0-1' | '1/2-1/2'
  timeControl,
  startedAt,
  endedAt,
  isRated = false,
  isPrivate = false,
}) {
  const [res] = await pool.execute(
    `INSERT INTO games
       (white_player_id, black_player_id, pgn, result, time_control, is_rated, is_private, started_at, ended_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [whiteId, blackId, pgn, result, timeControl, isRated ? 1 : 0, isPrivate ? 1 : 0, startedAt, endedAt]
  );
  return res.insertId;
}

/** All finished games a user played, newest first, with opponent usernames. */
export async function getGamesForUser(userId) {
  const [rows] = await pool.execute(
    `SELECT g.id, g.white_player_id, g.black_player_id, g.result,
            g.time_control, g.is_rated, g.started_at, g.ended_at,
            wu.username AS white_username, bu.username AS black_username
       FROM games g
       LEFT JOIN users wu ON wu.id = g.white_player_id
       LEFT JOIN users bu ON bu.id = g.black_player_id
      WHERE g.white_player_id = ? OR g.black_player_id = ?
      ORDER BY g.ended_at DESC, g.id DESC`,
    [userId, userId]
  );
  return rows;
}

/** A single game (with player names + PGN) for the replay viewer. */
export async function getGameById(id) {
  const [rows] = await pool.execute(
    `SELECT g.id, g.white_player_id, g.black_player_id, g.pgn, g.result,
            g.time_control, g.started_at, g.ended_at,
            wu.username AS white_username, bu.username AS black_username
       FROM games g
       LEFT JOIN users wu ON wu.id = g.white_player_id
       LEFT JOIN users bu ON bu.id = g.black_player_id
      WHERE g.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}
