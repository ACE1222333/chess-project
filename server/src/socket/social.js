import * as gm from "./gameManager.js";
import { emitToUser } from "./ioRef.js";
import { isOnline } from "./presence.js";
import { findById } from "../models/user.model.js";

/**
 * Direct game challenges. A user challenges another (online) user with a chosen
 * time control; the target accepts/declines. On accept we create a started game
 * (challenger = White) and send both players its code.
 */
const challenges = new Map(); // id -> { fromId, fromName, toId, timeControl }
let nextId = 1;

export function sendChallenge(io, socket, payload) {
  const toId = Number(payload?.toUserId);
  const timeControl = payload?.timeControl || "5+0";
  if (!toId || toId === socket.user.id) return;
  if (!isOnline(toId)) {
    return emitToUser(socket.user.id, "challenge:error", { error: "That player is offline." });
  }
  const id = String(nextId++);
  challenges.set(id, { fromId: socket.user.id, fromName: socket.user.username, toId, timeControl });
  emitToUser(toId, "challenge:incoming", {
    challengeId: id,
    fromId: socket.user.id,
    fromUsername: socket.user.username,
    timeControl,
  });
  emitToUser(socket.user.id, "challenge:sent", { challengeId: id, toId, timeControl });
}

export async function acceptChallenge(io, socket, payload) {
  const id = String(payload?.challengeId);
  const ch = challenges.get(id);
  if (!ch || ch.toId !== socket.user.id) return;
  challenges.delete(id);

  const white = await findById(ch.fromId);
  const black = await findById(ch.toId);
  if (!white || !black) return;

  const code = gm.createChallengeGame(
    io,
    { id: white.id, username: white.username },
    { id: black.id, username: black.username },
    ch.timeControl
  );
  emitToUser(ch.fromId, "challenge:accepted", { code });
  emitToUser(ch.toId, "challenge:accepted", { code });
}

export function declineChallenge(io, socket, payload) {
  const id = String(payload?.challengeId);
  const ch = challenges.get(id);
  if (!ch || ch.toId !== socket.user.id) return;
  challenges.delete(id);
  emitToUser(ch.fromId, "challenge:declined", { by: socket.user.username });
}
