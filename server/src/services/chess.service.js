import { Chess } from "chess.js";

/**
 * Server-side chess logic built on chess.js.
 *
 * These functions are STATELESS: the caller passes the current position (FEN)
 * and a move; we return the resulting position + status. This is the seed of
 * the server-authoritative model used in Phase 3 (multiplayer), where the
 * server — not the client — decides whether a move is legal. That matters for
 * cheating prevention: a tampered client can't force an illegal move if the
 * server independently validates every one.
 */

/** Snapshot of all game-ending / check conditions for a position. */
export function getStatus(chess) {
  return {
    turn: chess.turn(), // 'w' | 'b'
    isCheck: chess.isCheck(),
    isCheckmate: chess.isCheckmate(),
    isStalemate: chess.isStalemate(),
    isDraw: chess.isDraw(),
    isInsufficientMaterial: chess.isInsufficientMaterial(),
    isThreefoldRepetition: chess.isThreefoldRepetition(),
    isGameOver: chess.isGameOver(),
  };
}

/**
 * Validate a move against a position and, if legal, apply it.
 * @param {object} args
 * @param {string} [args.fen] Starting position (defaults to standard start).
 * @param {object|string} args.move { from, to, promotion? } or SAN string.
 * @returns {{ valid: boolean, error?: string, ...state }}
 */
export function validateAndApplyMove({ fen, move }) {
  let chess;
  try {
    chess = fen ? new Chess(fen) : new Chess();
  } catch {
    return { valid: false, error: "Invalid FEN." };
  }

  if (!move) {
    return { valid: false, error: "No move provided." };
  }

  let applied;
  try {
    applied = chess.move(move); // throws on illegal move in chess.js v1
  } catch {
    return { valid: false, error: "Illegal move." };
  }

  return {
    valid: true,
    move: {
      from: applied.from,
      to: applied.to,
      san: applied.san,
      promotion: applied.promotion || null,
      flags: applied.flags,
    },
    fen: chess.fen(),
    pgn: chess.pgn(),
    history: chess.history(), // SAN moves so far
    status: getStatus(chess),
  };
}
