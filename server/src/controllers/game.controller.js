import { validateAndApplyMove } from "../services/chess.service.js";
import { getGamesForUser, getGameById } from "../models/game.model.js";

/** Result relative to a given color: 'Win' | 'Loss' | 'Draw'. */
function outcomeFor(result, color) {
  if (result === "1/2-1/2") return "Draw";
  if (result === "1-0") return color === "w" ? "Win" : "Loss";
  if (result === "0-1") return color === "b" ? "Win" : "Loss";
  return "—";
}

/**
 * POST /api/game/validate-move
 * Body: { fen?: string, move: { from, to, promotion? } | string }
 * Returns the resulting position + status, or 400 for an illegal move.
 */
export function validateMove(req, res) {
  const { fen, move } = req.body;
  const result = validateAndApplyMove({ fen, move });
  if (!result.valid) {
    return res.status(400).json(result);
  }
  return res.json(result);
}

/** GET /api/game/history — the logged-in user's past games. */
export async function getMyGames(req, res, next) {
  try {
    const rows = await getGamesForUser(req.user.id);
    const games = rows.map((g) => {
      const myColor = g.white_player_id === req.user.id ? "w" : "b";
      const opponent =
        myColor === "w" ? g.black_username : g.white_username;
      return {
        id: g.id,
        opponent: opponent || "(unknown)",
        color: myColor === "w" ? "White" : "Black",
        result: g.result,
        outcome: outcomeFor(g.result, myColor),
        timeControl: g.time_control,
        isRated: !!g.is_rated,
        endedAt: g.ended_at,
      };
    });
    res.json({ games });
  } catch (err) {
    next(err);
  }
}

/** GET /api/game/:id — a single game's PGN + metadata for replay. */
export async function getGame(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "Invalid game id." });
    }
    const g = await getGameById(id);
    if (!g) return res.status(404).json({ error: "Game not found." });
    res.json({
      game: {
        id: g.id,
        white: g.white_username || "(unknown)",
        black: g.black_username || "(unknown)",
        result: g.result,
        timeControl: g.time_control,
        pgn: g.pgn,
        startedAt: g.started_at,
        endedAt: g.ended_at,
      },
    });
  } catch (err) {
    next(err);
  }
}
