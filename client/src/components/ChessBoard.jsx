import { useEffect, useMemo, useRef, useState } from "react";
import { Chessboard } from "react-chessboard";

import { useSettings } from "../context/SettingsContext.jsx";

/** Squares currently occupied by a piece, parsed from a FEN. */
function occupiedSquares(fen) {
  const set = new Set();
  const rows = fen.split(" ")[0].split("/");
  for (let r = 0; r < 8; r++) {
    let file = 0;
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) file += parseInt(ch, 10);
      else {
        set.add(String.fromCharCode(97 + file) + (8 - r));
        file++;
      }
    }
  }
  return set;
}

/**
 * Reusable board with chess.com-style interaction:
 *  - click a piece → highlight it + show dots (empty) / rings (captures)
 *  - click a destination → move; click same/elsewhere → deselect
 *  - drag-and-drop still works as an alternative
 *  - last move + selected square are highlighted
 *  - board colors come from the selected theme (SettingsContext)
 *
 * Props:
 *  - position (FEN)
 *  - onMove(from, to) => boolean   (accept = true; false snaps back)
 *  - getLegalMoves(square) => verbose moves[]  (enables hints/click-to-move)
 *  - lastMove: { from, to } | null
 *  - interactive (default true) — enable click-to-move
 *  - allowDragging (default true)
 *  - boardOrientation, id, maxWidth (px cap on the rendered board, default 480)
 */
const PREMOVE_COLOR = "rgba(90, 140, 235, 0.55)";

export default function ChessBoard({
  position,
  onMove,
  getLegalMoves,
  lastMove = null,
  premove = null,
  arrows = null,
  interactive = true,
  allowDragging = true,
  boardOrientation = "white",
  id = "board",
  maxWidth = 480,
}) {
  const { theme } = useSettings();
  const [selected, setSelected] = useState(null);
  const lastClickRef = useRef({ square: null, t: 0 });

  // Clear selection whenever the position changes (a move was made).
  useEffect(() => {
    setSelected(null);
  }, [position]);

  const targetSquares = useMemo(() => {
    if (!selected || !getLegalMoves) return [];
    return [...new Set(getLegalMoves(selected).map((m) => m.to))];
  }, [selected, getLegalMoves, position]);

  function activate(square) {
    if (!interactive) return;
    // Dedupe: react-chessboard may fire both onSquareClick and onPieceClick.
    const now = Date.now();
    if (lastClickRef.current.square === square && now - lastClickRef.current.t < 80) {
      return;
    }
    lastClickRef.current = { square, t: now };

    if (selected) {
      if (square === selected) return setSelected(null);
      if (targetSquares.includes(square)) {
        setSelected(null);
        if (onMove) onMove(selected, square);
        return;
      }
      // Clicked another square: select it if it has legal moves, else deselect.
      const moves = getLegalMoves ? getLegalMoves(square) : [];
      setSelected(moves.length ? square : null);
      return;
    }
    const moves = getLegalMoves ? getLegalMoves(square) : [];
    if (moves.length) setSelected(square);
  }

  const occ = useMemo(() => occupiedSquares(position), [position]);

  const squareStyles = useMemo(() => {
    const styles = {};
    const highlight = { boxShadow: `inset 0 0 0 100px ${theme.highlight}` };
    const merge = (sq, s) => (styles[sq] = { ...(styles[sq] || {}), ...s });

    if (lastMove) {
      merge(lastMove.from, highlight);
      merge(lastMove.to, highlight);
    }
    if (premove) {
      const pm = { boxShadow: `inset 0 0 0 100px ${PREMOVE_COLOR}` };
      merge(premove.from, pm);
      merge(premove.to, pm);
    }
    if (selected) merge(selected, highlight);

    for (const to of targetSquares) {
      if (occ.has(to)) {
        // capture: ring hugging the square edge
        merge(to, {
          backgroundImage: `radial-gradient(circle, transparent 64%, ${theme.hint} 66%)`,
        });
      } else {
        // quiet move: centered dot
        merge(to, {
          backgroundImage: `radial-gradient(circle, ${theme.hint} 22%, transparent 24%)`,
        });
      }
    }
    return styles;
  }, [theme, lastMove, selected, targetSquares, occ]);

  const options = {
    id,
    position,
    boardOrientation,
    allowDragging,
    animationDurationInMs: 200,
    lightSquareStyle: { backgroundColor: theme.light },
    darkSquareStyle: { backgroundColor: theme.dark },
    squareStyles,
    ...(arrows ? { arrows } : {}),
    onPieceDrop: ({ sourceSquare, targetSquare }) => {
      setSelected(null);
      if (!targetSquare || !onMove) return false;
      return onMove(sourceSquare, targetSquare);
    },
    ...(interactive
      ? {
          onSquareClick: ({ square }) => activate(square),
          onPieceClick: ({ square }) => activate(square),
        }
      : {}),
  };

  return (
    <div style={{ width: "100%", maxWidth, margin: "0 auto" }}>
      <Chessboard options={options} />
    </div>
  );
}
