import { useCallback, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";

/**
 * Reusable chess game state built on chess.js.
 *
 * This is the shared "brain" reused across Local Play, vs-Engine, and Puzzles:
 * it owns the rules (legal moves, check/mate/draw) while the board component
 * stays purely presentational. Multiplayer (Phase 3) will instead take its
 * position from the server, but the same board component is reused.
 *
 * chess.js is mutable, so we keep one instance in a ref and bump a `fen`
 * state value to trigger re-renders after each mutation.
 */
export function useChessGame(initialFen) {
  const gameRef = useRef(null);
  if (gameRef.current === null) {
    gameRef.current = initialFen ? new Chess(initialFen) : new Chess();
  }
  const game = gameRef.current;

  const [fen, setFen] = useState(game.fen());

  /**
   * Attempt a move. Returns the move object augmented with post-move state
   * (isCheck / isCheckmate / isGameOver) so callers can pick a sound, else null.
   */
  const makeMove = useCallback(
    (move) => {
      try {
        const result = game.move(move);
        const info = {
          ...result,
          isCheck: game.isCheck(),
          isCheckmate: game.isCheckmate(),
          isGameOver: game.isGameOver(),
        };
        setFen(game.fen());
        return info;
      } catch {
        return null; // illegal move
      }
    },
    [game]
  );

  /** Verbose legal moves from a square (used to detect promotions, etc.). */
  const legalMovesFrom = useCallback(
    (square) => game.moves({ square, verbose: true }),
    [game]
  );

  const reset = useCallback(() => {
    game.reset();
    setFen(game.fen());
  }, [game]);

  const undo = useCallback(() => {
    game.undo();
    setFen(game.fen());
  }, [game]);

  // Derived state — recomputed whenever the position (fen) changes.
  const history = useMemo(() => game.history(), [game, fen]);

  const status = useMemo(() => {
    const isCheckmate = game.isCheckmate();
    const isStalemate = game.isStalemate();
    const isThreefold = game.isThreefoldRepetition();
    const isInsufficient = game.isInsufficientMaterial();
    const isDraw = game.isDraw();
    const turn = game.turn(); // side to move

    let outcome = null; // human-readable result
    if (isCheckmate) {
      outcome = turn === "w" ? "Black wins by checkmate" : "White wins by checkmate";
    } else if (isStalemate) {
      outcome = "Draw by stalemate";
    } else if (isThreefold) {
      outcome = "Draw by threefold repetition";
    } else if (isInsufficient) {
      outcome = "Draw by insufficient material";
    } else if (isDraw) {
      outcome = "Draw (50-move rule)";
    }

    return {
      turn,
      isCheck: game.isCheck(),
      isCheckmate,
      isStalemate,
      isDraw: isDraw || isStalemate,
      isGameOver: game.isGameOver(),
      outcome,
    };
  }, [game, fen]);

  return { fen, makeMove, legalMovesFrom, reset, undo, history, status };
}
