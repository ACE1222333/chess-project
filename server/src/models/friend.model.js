import pool from "../config/db.js";

/**
 * Friendships are stored as a single directed row: user_id (requester) →
 * friend_id (addressee), with status pending|accepted. Membership queries look
 * in both directions.
 */

/** The relationship row between two users (either direction), or null. */
export async function getRelationship(a, b) {
  const [rows] = await pool.execute(
    `SELECT * FROM friends
      WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)
      LIMIT 1`,
    [a, b, b, a]
  );
  return rows[0] || null;
}

export async function createRequest(userId, friendId) {
  const [res] = await pool.execute(
    "INSERT INTO friends (user_id, friend_id, status) VALUES (?, ?, 'pending')",
    [userId, friendId]
  );
  return res.insertId;
}

/** Accept a pending request that was addressed TO `me` FROM `requesterId`. */
export async function acceptRequest(me, requesterId) {
  const [res] = await pool.execute(
    "UPDATE friends SET status='accepted' WHERE user_id = ? AND friend_id = ? AND status='pending'",
    [requesterId, me]
  );
  return res.affectedRows > 0;
}

/** Remove any relationship between two users (decline / cancel / unfriend). */
export async function removeRelationship(a, b) {
  const [res] = await pool.execute(
    `DELETE FROM friends
      WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`,
    [a, b, b, a]
  );
  return res.affectedRows > 0;
}

/** Accepted friends of a user, with basic profile info. */
export async function getAcceptedFriends(userId) {
  const [rows] = await pool.execute(
    `SELECT u.id, u.username, u.rating
       FROM friends f
       JOIN users u ON u.id = CASE WHEN f.user_id = ? THEN f.friend_id ELSE f.user_id END
      WHERE (f.user_id = ? OR f.friend_id = ?) AND f.status = 'accepted'
      ORDER BY u.username`,
    [userId, userId, userId]
  );
  return rows;
}

/** Accepted friends' ids only (for presence broadcasts). */
export async function getAcceptedFriendIds(userId) {
  const rows = await getAcceptedFriends(userId);
  return rows.map((r) => r.id);
}

/** Pending requests addressed TO this user (incoming). */
export async function getIncomingRequests(userId) {
  const [rows] = await pool.execute(
    `SELECT u.id, u.username, u.rating
       FROM friends f JOIN users u ON u.id = f.user_id
      WHERE f.friend_id = ? AND f.status = 'pending'
      ORDER BY f.created_at DESC`,
    [userId]
  );
  return rows;
}

/** Pending requests this user has sent (outgoing). */
export async function getOutgoingRequests(userId) {
  const [rows] = await pool.execute(
    `SELECT u.id, u.username, u.rating
       FROM friends f JOIN users u ON u.id = f.friend_id
      WHERE f.user_id = ? AND f.status = 'pending'
      ORDER BY f.created_at DESC`,
    [userId]
  );
  return rows;
}
