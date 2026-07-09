import { createChallengeGame } from "./gameManager.js";
import { emitToUser } from "./ioRef.js";
import { findById } from "../models/user.model.js";

/**
 * Queue-based matchmaking. Separate from room codes (which are "play a friend").
 *
 * Design for concurrency safety: joins/cancels only MUTATE the queues; all
 * pairing happens in ONE server-side loop (tick) on an interval. Because tick
 * runs synchronously and removes both players atomically when it pairs them, a
 * player can never be double-paired or left stranded after a match.
 */
const queues = new Map(); // exact timeControl -> [entries]
const DEFAULT_RATING = 1200;
const BASE_RANGE = 100; // ±100 to start
const WIDEN_EVERY_MS = 5000; // every 5s…
const WIDEN_STEP = 50; // …widen the allowed gap by 50
const TICK_MS = 2000;

/** How far apart two ratings may be, based on how long a player has waited. */
function allowedRange(entry, now) {
  return BASE_RANGE + WIDEN_STEP * Math.floor((now - entry.joinedAt) / WIDEN_EVERY_MS);
}

function removeUser(userId) {
  for (const [tc, q] of queues) {
    const next = q.filter((e) => e.userId !== userId);
    if (next.length !== q.length) queues.set(tc, next);
  }
}

export function joinQueue(io, socket, payload) {
  const timeControl = String(payload?.timeControl || "5+0");
  removeUser(socket.user.id); // never in two queues at once

  // Add to the queue SYNCHRONOUSLY so a cancel/disconnect that arrives before
  // the DB lookup returns can still remove the player. We fill in the real
  // rating a moment later (the entry object is the same reference in the queue).
  const entry = {
    userId: socket.user.id,
    username: socket.user.username,
    rating: DEFAULT_RATING,
    joinedAt: Date.now(),
    timeControl,
  };
  const q = queues.get(timeControl) || [];
  q.push(entry);
  queues.set(timeControl, q);
  emitToUser(socket.user.id, "matchmaking:searching", { timeControl });

  findById(socket.user.id)
    .then((user) => {
      if (user?.rating != null) entry.rating = user.rating;
    })
    .catch(() => {});
}

export function cancel(io, socket) {
  removeUser(socket.user.id);
  emitToUser(socket.user.id, "matchmaking:cancelled", {});
}

export function handleDisconnect(socket) {
  removeUser(socket.user.id);
}

function createMatch(io, a, b, timeControl) {
  const aWhite = Math.random() < 0.5;
  const white = aWhite ? a : b;
  const black = aWhite ? b : a;
  const code = createChallengeGame(
    io,
    { id: white.userId, username: white.username },
    { id: black.userId, username: black.username },
    timeControl,
    { rated: true }
  );
  emitToUser(a.userId, "match:found", {
    code,
    color: white.userId === a.userId ? "w" : "b",
    opponent: { username: b.username, rating: b.rating },
  });
  emitToUser(b.userId, "match:found", {
    code,
    color: white.userId === b.userId ? "w" : "b",
    opponent: { username: a.username, rating: a.rating },
  });
}

/** One pairing pass over every queue. */
function tick(io) {
  const now = Date.now();
  for (const [tc, q] of queues) {
    if (q.length < 2) continue;
    const sorted = [...q].sort((x, y) => x.rating - y.rating);
    const paired = new Set();

    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i];
      if (paired.has(a.userId)) continue;
      // Nearest-rated unpaired neighbor (list is sorted, so it's the next one).
      let j = i + 1;
      while (j < sorted.length && paired.has(sorted[j].userId)) j++;
      if (j >= sorted.length) break;
      const b = sorted[j];
      const diff = Math.abs(a.rating - b.rating);
      if (diff <= Math.max(allowedRange(a, now), allowedRange(b, now))) {
        paired.add(a.userId);
        paired.add(b.userId);
        createMatch(io, a, b, tc);
      }
    }
    if (paired.size) queues.set(tc, q.filter((e) => !paired.has(e.userId)));
  }
}

let loop = null;
export function startMatchmakingLoop(io) {
  if (loop) return;
  loop = setInterval(() => tick(io), TICK_MS);
}
