/**
 * Decide which sound a move should play, based on the chess.js move RESULT
 * (flags + post-move check/game-over) — not guessed from the UI.
 *
 * chess.js move flags: 'c' capture, 'e' en-passant, 'k'/'q' castle, 'p' promo.
 * Priority: game end > check > castle > capture > normal move.
 */
export function resolveMoveSound({ flags = "", isCheck = false, isGameOver = false }) {
  if (isGameOver) return "game-end";
  if (isCheck) return "check";
  if (flags.includes("k") || flags.includes("q")) return "castle";
  if (flags.includes("c") || flags.includes("e")) return "capture";
  return "move";
}
