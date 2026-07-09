import pool from "../config/db.js";
import { computeNewRating } from "../utils/elo.js";

/**
 * Apply the ELO change for both players of a just-finished rated game and
 * record it in rating_history, all in one transaction.
 *
 * Row locks are acquired in ascending user-id order (not "white then black")
 * so two rated games finishing at the same time — sharing a pair of users in
 * either order — can never deadlock against each other.
 *
 * @param gameId Games.id the result belongs to (may be null if the game row
 *   itself failed to save — rating_history.game_id is nullable for that case).
 * @param whiteEntry { userId, score }  score: 1 win / 0.5 draw / 0 loss
 * @param blackEntry { userId, score }
 * @returns { [userId]: { newRating, delta } } for both players
 */
export async function applyRatingResults(gameId, whiteEntry, blackEntry) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [a, b] = [whiteEntry, blackEntry].sort((x, y) => x.userId - y.userId);

    const [[aRow]] = await conn.execute("SELECT rating FROM users WHERE id = ? FOR UPDATE", [a.userId]);
    const [[bRow]] = await conn.execute("SELECT rating FROM users WHERE id = ? FOR UPDATE", [b.userId]);
    const [[aCount]] = await conn.query("SELECT COUNT(*) AS c FROM rating_history WHERE user_id = ?", [a.userId]);
    const [[bCount]] = await conn.query("SELECT COUNT(*) AS c FROM rating_history WHERE user_id = ?", [b.userId]);

    const aResult = computeNewRating(aRow.rating, bRow.rating, a.score, aCount.c);
    const bResult = computeNewRating(bRow.rating, aRow.rating, b.score, bCount.c);

    await conn.execute("UPDATE users SET rating = ? WHERE id = ?", [aResult.newRating, a.userId]);
    await conn.execute(
      "INSERT INTO rating_history (user_id, rating, game_id) VALUES (?, ?, ?)",
      [a.userId, aResult.newRating, gameId]
    );
    await conn.execute("UPDATE users SET rating = ? WHERE id = ?", [bResult.newRating, b.userId]);
    await conn.execute(
      "INSERT INTO rating_history (user_id, rating, game_id) VALUES (?, ?, ?)",
      [b.userId, bResult.newRating, gameId]
    );

    await conn.commit();
    return { [a.userId]: aResult, [b.userId]: bResult };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/** Current ratings for a batch of user ids, e.g. for the spectator lobby list. */
export async function findRatingsByIds(ids) {
  if (!ids.length) return [];
  const placeholders = ids.map(() => "?").join(",");
  const [rows] = await pool.execute(`SELECT id, rating FROM users WHERE id IN (${placeholders})`, ids);
  return rows;
}
