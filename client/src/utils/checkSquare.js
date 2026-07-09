import { Chess } from "chess.js";

/**
 * The square of the king currently in check for a given FEN, or null if
 * nobody's in check. Used to drive the "Glow" theme's persistent check pulse
 * — kept as a standalone FEN->square lookup (rather than requiring callers
 * to expose their live chess.js instance) so every board page can call it
 * the same way regardless of how it manages its own game state.
 */
export function findCheckSquareFromFen(fen) {
  if (!fen) return null;
  let chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null;
  }
  if (!chess.isCheck()) return null;
  const turn = chess.turn();
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece && piece.type === "k" && piece.color === turn) return piece.square;
    }
  }
  return null;
}
