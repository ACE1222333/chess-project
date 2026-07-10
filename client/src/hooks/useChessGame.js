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

  // Moves undone via undo(), most-recently-undone last — replayed by redo().
  // Any new move played invalidates this (can't redo past a diverging line).
  const redoStackRef = useRef([]);

  const [fen, setFen] = useState(game.fen());

  /**
   * Attempt a move. Returns the move object augmented with post-move state
   * (isCheck / isCheckmate / isGameOver) so callers can pick a sound, else null.
   */
  const makeMove = useCallback(
    (move) => {
      try {
        const result = game.move(move);
        redoStackRef.current = [];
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
    redoStackRef.current = [];
    setFen(game.fen());
  }, [game]);

  /** Undo one ply. Returns the undone move (for sound/UI) or null if there was none. */
  const undo = useCallback(() => {
    const undone = game.undo();
    if (undone) redoStackRef.current.push(undone);
    setFen(game.fen());
    return undone;
  }, [game]);

  /**
   * Replay the most recently undone move. Returns move info (same shape as
   * makeMove) so callers can pick a sound, or null if there's nothing to redo.
   */
  const redo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (!next) return null;
    const result = game.move({ from: next.from, to: next.to, promotion: next.promotion });
    if (!result) return null;
    const info = {
      ...result,
      isCheck: game.isCheck(),
      isCheckmate: game.isCheckmate(),
      isGameOver: game.isGameOver(),
    };
    setFen(game.fen());
    return info;
  }, [game]);

  const canRedo = redoStackRef.current.length > 0;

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
    let reason = null; // slug matching the server's gameManager.js result.reason vocabulary
    let winner = null; // 'w' | 'b' | null — who the game-over favors, if anyone
    if (isCheckmate) {
      winner = turn === "w" ? "b" : "w";
      outcome = winner === "w" ? "White wins by checkmate" : "Black wins by checkmate";
      reason = "checkmate";
    } else if (isStalemate) {
      outcome = "Draw by stalemate";
      reason = "stalemate";
    } else if (isThreefold) {
      outcome = "Draw by threefold repetition";
      reason = "threefold repetition";
    } else if (isInsufficient) {
      outcome = "Draw by insufficient material";
      reason = "insufficient material";
    } else if (isDraw) {
      outcome = "Draw (50-move rule)";
      reason = "fifty-move rule";
    }

    return {
      turn,
      isCheck: game.isCheck(),
      isCheckmate,
      isStalemate,
      isDraw: isDraw || isStalemate,
      isGameOver: game.isGameOver(),
      outcome,
      reason,
      winner,
    };
  }, [game, fen]);

  return { fen, makeMove, legalMovesFrom, reset, undo, redo, canRedo, history, status };
}
