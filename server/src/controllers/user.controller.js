import {
  findPublicByUsername,
  getRecord,
  updateBio,
  findById,
} from "../models/user.model.js";
import { getGamesForUser } from "../models/game.model.js";
import { isOnline } from "../socket/presence.js";

function outcomeFor(result, color) {
  if (result === "1/2-1/2") return "Draw";
  if (result === "1-0") return color === "w" ? "Win" : "Loss";
  if (result === "0-1") return color === "b" ? "Win" : "Loss";
  return "—";
}

/** GET /api/users/:username — public profile + record + recent games. */
export async function getProfile(req, res, next) {
  try {
    const user = await findPublicByUsername(req.params.username);
    if (!user) return res.status(404).json({ error: "User not found." });

    const [record, gamesRaw] = await Promise.all([
      getRecord(user.id),
      getGamesForUser(user.id),
    ]);

    const recentGames = gamesRaw.slice(0, 10).map((g) => {
      const color = g.white_player_id === user.id ? "w" : "b";
      const opponent = color === "w" ? g.black_username : g.white_username;
      return {
        id: g.id,
        opponent: opponent || "(unknown)",
        outcome: outcomeFor(g.result, color),
        result: g.result,
        endedAt: g.ended_at,
      };
    });

    res.json({
      profile: {
        id: user.id,
        username: user.username,
        rating: user.rating,
        bio: user.bio || "",
        createdAt: user.created_at,
        online: isOnline(user.id),
        record,
        recentGames,
        isSelf: req.user?.id === user.id,
      },
    });
  } catch (err) {
    next(err);
  }
}

/** PATCH /api/users/me  body: { bio } — update own bio. */
export async function updateMe(req, res, next) {
  try {
    const bio = (req.body.bio || "").slice(0, 280);
    await updateBio(req.user.id, bio);
    const me = await findById(req.user.id);
    res.json({ bio: me.bio || "" });
  } catch (err) {
    next(err);
  }
}
