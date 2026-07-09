/**
 * In-memory online presence. A user is "online" while they have at least one
 * active socket connection (they may have several tabs open, so we count).
 *
 * This lives in the same Node process as Express, so HTTP controllers can call
 * isOnline() directly.
 */
const counts = new Map(); // userId -> number of active sockets

export function addConnection(userId) {
  counts.set(userId, (counts.get(userId) || 0) + 1);
  return counts.get(userId) === 1; // true if this user just came online
}

export function removeConnection(userId) {
  const n = (counts.get(userId) || 0) - 1;
  if (n <= 0) {
    counts.delete(userId);
    return true; // true if this user just went offline
  }
  counts.set(userId, n);
  return false;
}

export function isOnline(userId) {
  return counts.has(Number(userId));
}
