/**
 * Pure analysis helpers (no engine / no React, aside from chess.js which is
 * already a core dependency) so they can be unit-tested.
 *
 * Convention: a "white score" is centipawns from White's perspective, with
 * mate encoded as a large magnitude near ±MATE. Stockfish reports scores from
 * the side-to-move's perspective, so we normalize first.
 */
import { Chess } from "chess.js";

export const MATE = 100000;

/** Normalize an engine score {cp}|{mate} (side-to-move) to White's perspective. */
export function toWhiteScore(score, sideToMove) {
  const sign = sideToMove === "w" ? 1 : -1;
  if (score.mate != null) {
    // Encode mate distance so shorter mates are more extreme.
    const v = score.mate > 0 ? MATE - score.mate : -MATE - score.mate;
    return sign * v;
  }
  return sign * (score.cp || 0);
}

export const isMateScore = (whiteScore) => Math.abs(whiteScore) > MATE - 1000;

/** Human-readable eval string, e.g. "+1.24" or "M3" / "-M2". */
export function formatEval(whiteScore) {
  if (isMateScore(whiteScore)) {
    const movesTo = MATE - Math.abs(whiteScore);
    return (whiteScore > 0 ? "M" : "-M") + movesTo;
  }
  const pawns = whiteScore / 100;
  return (pawns >= 0 ? "+" : "") + pawns.toFixed(2);
}

/** Win probability (0–100) for White from a white-centric centipawn score. */
export function winPercent(whiteScore) {
  if (isMateScore(whiteScore)) return whiteScore > 0 ? 100 : 0;
  const cp = Math.max(-1500, Math.min(1500, whiteScore));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

const TAGS = ["Brilliant", "Best", "Good", "Inaccuracy", "Mistake", "Blunder"];
export const TAG_META = {
  Brilliant: { color: "var(--accent)", symbol: "!!" },
  Best: { color: "var(--success)", symbol: "★" },
  Good: { color: "var(--success)", symbol: "" },
  Inaccuracy: { color: "var(--accent)", symbol: "?!" },
  Mistake: { color: "var(--danger)", symbol: "?" },
  Blunder: { color: "var(--danger)", symbol: "??" },
};

/** Piece values used only for the brilliancy sacrifice check below. */
const PIECE_VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/**
 * Is the piece that just landed on `toSquare` capturable by an opponent
 * piece of equal-or-lesser value? Used to detect a genuine sacrifice for
 * the "Brilliant" tag — a piece hanging to a lesser/equal attacker that the
 * mover chose to allow anyway.
 */
function isHanging(afterFen, toSquare, movedPieceType) {
  let chess;
  try {
    chess = new Chess(afterFen);
  } catch {
    return false;
  }
  const movedValue = PIECE_VALUE[String(movedPieceType).toLowerCase()] || 0;
  const replies = chess.moves({ verbose: true });
  return replies.some(
    (m) => m.to === toSquare && /[ce]/.test(m.flags) && (PIECE_VALUE[m.piece.toLowerCase()] || 0) <= movedValue
  );
}

/**
 * Classify a played move.
 *  - beforeWhite: eval of the position BEFORE the move (best play) — white score
 *  - afterWhite:  eval of the position AFTER the played move — white score
 *  - moverColor: 'w' | 'b'
 *  - playedUci / bestUci: to detect an exactly-best move
 *  - afterFen / toSquare / pieceType (optional): the resulting FEN, the move's
 *      destination square, and the moved piece's type — enables upgrading an
 *      exactly-best move to "Brilliant" when it's also a real sacrifice
 *      (piece left hanging to an equal-or-lesser attacker) that still leaves
 *      the mover in good shape, in a position that wasn't already decided.
 * Thresholds (mover's centipawn loss): <0.2 Good, 0.2–0.5 Inaccuracy,
 * 0.5–1.0 Mistake, >1.0 or a missed mate = Blunder. Playing the engine's top
 * move = Best (or Brilliant, see above).
 */
export function classifyMove({
  beforeWhite,
  afterWhite,
  moverColor,
  playedUci,
  bestUci,
  afterFen,
  toSquare,
  pieceType,
}) {
  if (playedUci && bestUci && playedUci === bestUci) {
    if (afterFen && toSquare && pieceType && Math.abs(beforeWhite) <= 600) {
      const sign = moverColor === "w" ? 1 : -1;
      const value = PIECE_VALUE[String(pieceType).toLowerCase()] || 0;
      const afterMover = sign * afterWhite;
      if (value >= 3 && afterMover >= -100 && isHanging(afterFen, toSquare, pieceType)) {
        return "Brilliant";
      }
    }
    return "Best";
  }

  const sign = moverColor === "w" ? 1 : -1;
  const before = sign * beforeWhite; // best the mover could get
  const after = sign * afterWhite; // what they got

  // Missed forced mate → blunder.
  const hadMate = isMateScore(beforeWhite) && before > 0;
  const keptMate = isMateScore(afterWhite) && after > 0;
  if (hadMate && !keptMate) return "Blunder";

  const lossPawns = Math.max(0, before - after) / 100;
  if (lossPawns < 0.2) return "Good";
  if (lossPawns < 0.5) return "Inaccuracy";
  if (lossPawns <= 1.0) return "Mistake";
  return "Blunder";
}

/** Per-move accuracy (0–100) from the mover's win% drop (win-probability model). */
export function moveAccuracy(beforeWhite, afterWhite, moverColor) {
  const wBefore = moverColor === "w" ? winPercent(beforeWhite) : 100 - winPercent(beforeWhite);
  const wAfter = moverColor === "w" ? winPercent(afterWhite) : 100 - winPercent(afterWhite);
  const drop = Math.max(0, wBefore - wAfter);
  const acc = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

/** Average a list of per-move accuracies into a player accuracy %. */
export function averageAccuracy(accuracies) {
  if (!accuracies.length) return null;
  const sum = accuracies.reduce((a, b) => a + b, 0);
  return Math.round((sum / accuracies.length) * 10) / 10;
}

export { TAGS };
