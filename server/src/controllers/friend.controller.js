import * as F from "../models/friend.model.js";
import { findByUsername, findById } from "../models/user.model.js";
import { isOnline } from "../socket/presence.js";
import { emitToUser } from "../socket/ioRef.js";

/** Notify a user so their friends UI can refresh. */
const notify = (userId) => emitToUser(userId, "friends:update", {});

/** GET /api/friends — accepted friends (with online flag) + incoming/outgoing. */
export async function listFriends(req, res, next) {
  try {
    const me = req.user.id;
    const [friends, incoming, outgoing] = await Promise.all([
      F.getAcceptedFriends(me),
      F.getIncomingRequests(me),
      F.getOutgoingRequests(me),
    ]);
    res.json({
      friends: friends.map((f) => ({ ...f, online: isOnline(f.id) })),
      incoming,
      outgoing,
    });
  } catch (err) {
    next(err);
  }
}

/** POST /api/friends/request  body: { username } — send (or auto-accept reverse). */
export async function sendRequest(req, res, next) {
  try {
    const me = req.user.id;
    const target = await findByUsername((req.body.username || "").trim());
    if (!target) return res.status(404).json({ error: "User not found." });
    if (target.id === me) return res.status(400).json({ error: "You can't friend yourself." });

    const existing = await F.getRelationship(me, target.id);
    if (existing) {
      if (existing.status === "accepted") {
        return res.status(409).json({ error: "Already friends." });
      }
      // A pending request already exists. If THEY requested ME, accept it.
      if (existing.user_id === target.id) {
        await F.acceptRequest(me, target.id);
        notify(target.id);
        return res.json({ status: "accepted" });
      }
      return res.status(409).json({ error: "Request already sent." });
    }

    await F.createRequest(me, target.id);
    notify(target.id);
    res.status(201).json({ status: "pending" });
  } catch (err) {
    next(err);
  }
}

/** POST /api/friends/accept  body: { userId } — accept a request addressed to me. */
export async function acceptRequest(req, res, next) {
  try {
    const me = req.user.id;
    const requesterId = Number(req.body.userId);
    const okAccept = await F.acceptRequest(me, requesterId);
    if (!okAccept) return res.status(404).json({ error: "No pending request from that user." });
    notify(requesterId);
    res.json({ status: "accepted" });
  } catch (err) {
    next(err);
  }
}

/** POST /api/friends/remove  body: { userId } — decline / cancel / unfriend. */
export async function removeFriend(req, res, next) {
  try {
    const me = req.user.id;
    const otherId = Number(req.body.userId);
    await F.removeRelationship(me, otherId);
    notify(otherId);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

/** GET /api/friends/status/:userId — relationship of me to another user. */
export async function relationshipStatus(req, res, next) {
  try {
    const me = req.user.id;
    const otherId = Number(req.params.userId);
    if (!(await findById(otherId))) return res.status(404).json({ error: "User not found." });
    const rel = await F.getRelationship(me, otherId);
    let status = "none";
    if (rel) {
      if (rel.status === "accepted") status = "friends";
      else status = rel.user_id === me ? "outgoing" : "incoming";
    }
    res.json({ status, online: isOnline(otherId) });
  } catch (err) {
    next(err);
  }
}
