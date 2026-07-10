import { useEffect, useMemo, useRef, useState } from "react";
import { Chessboard } from "react-chessboard";

import { useSettings } from "../context/SettingsContext.jsx";
import { useReducedMotion } from "../lib/motion/useReducedMotion.js";
import MoveQualityBadge from "./MoveQualityBadge.jsx";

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
 *  - lastMove: { from, to, captured? } | null — `captured` drives the "Glow"
 *      theme's bigger capture pulse vs. its plain move pulse, and the
 *      "Cinematic" theme's capture flash + board shake
 *  - checkSquare: square string | null — the checked king's square, drives
 *      the "Glow" theme's persistent check pulse and the "Cinematic" theme's
 *      board-wide check flash (ignored by other themes)
 *  - checkmate: boolean — is the CURRENT position the checkmating move? Only
 *      the "Cinematic" theme uses this (winning/losing square flourish)
 *  - slowMotion: boolean — halves the "Cinematic" theme's effect playback
 *      speed (cosmetic only; never touches real move/clock timing)
 *  - interactive (default true) — enable click-to-move
 *  - allowDragging (default true)
 *  - boardOrientation, id, maxWidth (px cap on the rendered board, default 480)
 *  - moveQualityBadge: { square, tag } | null — Analysis-only. When set, draws
 *      a small chess.com-style move-quality icon badge in the corner of that
 *      one square (see MoveQualityBadge.jsx). Omitted entirely everywhere else,
 *      so it never changes rendering for live/local play or replay.
 */
const PREMOVE_COLOR = "rgba(90, 140, 235, 0.55)";

export default function ChessBoard({
  position,
  onMove,
  getLegalMoves,
  lastMove = null,
  premove = null,
  checkSquare = null,
  checkmate = false,
  slowMotion = false,
  arrows = null,
  interactive = true,
  allowDragging = true,
  boardOrientation = "white",
  id = "board",
  maxWidth = 480,
  moveQualityBadge = null,
}) {
  const { theme } = useSettings();
  const reducedMotion = useReducedMotion();
  const [selected, setSelected] = useState(null);
  const lastClickRef = useRef({ square: null, t: 0 });

  const isGlow = theme.effects === "glow";
  const isCinematic = theme.effects === "cinematic";
  // Cinematic's spec is explicit: reduced motion falls back to the color
  // scheme only — no shake/flash/flourish/slow-motion, so every Cinematic
  // branch below is gated on this rather than on `isCinematic` alone.
  const cinematicActive = isCinematic && !reducedMotion;
  const effectiveSlowMotion = cinematicActive && slowMotion;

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
      if (isGlow) {
        // Destination square gets an event-driven pulse instead of the flat
        // highlight: a bigger/brighter burst for captures than for quiet
        // moves. Reduced motion gets the same colors as a static glow, no
        // animation.
        merge(
          lastMove.to,
          reducedMotion
            ? {
                boxShadow: lastMove.captured
                  ? "inset 0 0 0 100px rgba(214, 95, 95, 0.4), 0 0 16px 8px rgba(214, 95, 95, 0.7)"
                  : "inset 0 0 0 100px rgba(201, 124, 74, 0.35), 0 0 14px 6px rgba(201, 124, 74, 0.6)",
              }
            : {
                animation: lastMove.captured
                  ? "glow-capture-pulse 650ms ease-out forwards"
                  : "glow-move-pulse 550ms ease-out forwards",
              }
        );
      } else if (cinematicActive && checkmate) {
        // The winning move gets a bigger, settled flourish instead of the
        // normal capture/move styling — "this is the highlight" moment.
        merge(lastMove.to, {
          animation: `cinematic-mate-win ${effectiveSlowMotion ? 1400 : 700}ms ease-out forwards`,
        });
      } else if (cinematicActive && lastMove.captured) {
        merge(lastMove.to, {
          animation: `cinematic-capture-flash ${effectiveSlowMotion ? 560 : 280}ms ease-out forwards`,
        });
      } else {
        merge(lastMove.to, highlight);
      }
    }
    if (premove) {
      const pm = { boxShadow: `inset 0 0 0 100px ${PREMOVE_COLOR}` };
      merge(premove.from, pm);
      merge(premove.to, pm);
    }
    if (selected) merge(selected, highlight);

    if (isGlow && checkSquare) {
      // Persistent pulse for as long as the king remains in check.
      merge(
        checkSquare,
        reducedMotion
          ? { boxShadow: "inset 0 0 0 100px rgba(214, 95, 95, 0.24), 0 0 16px 8px rgba(214, 95, 95, 0.75)" }
          : { animation: "glow-check-pulse 1.4s ease-in-out infinite" }
      );
    }
    if (cinematicActive && checkmate && checkSquare) {
      // The mated king's square desaturates/dims — the loser fades while the
      // winning square (above) flourishes.
      merge(checkSquare, {
        animation: `cinematic-mate-lose ${effectiveSlowMotion ? 1000 : 500}ms ease-out forwards`,
      });
    }

    for (const to of targetSquares) {
      const dotStyle = occ.has(to)
        ? { backgroundImage: `radial-gradient(circle, transparent 64%, ${theme.hint} 66%)` } // capture ring
        : { backgroundImage: `radial-gradient(circle, ${theme.hint} 22%, transparent 24%)` }; // quiet-move dot
      if (isGlow) {
        merge(to, {
          ...dotStyle,
          ...(reducedMotion
            ? { filter: "drop-shadow(0 0 4px rgba(201, 124, 74, 0.7))" }
            : { animation: "glow-dot-pulse 1.8s ease-in-out infinite" }),
        });
      } else {
        merge(to, dotStyle);
      }
    }
    return styles;
  }, [
    theme,
    lastMove,
    selected,
    targetSquares,
    occ,
    checkSquare,
    reducedMotion,
    isGlow,
    cinematicActive,
    checkmate,
    effectiveSlowMotion,
  ]);

  // Board-wide effects (not per-square): a brief shake on the board
  // container for captures, and a full-board vignette flash the instant a
  // king goes into check. Both are pure functions of props already
  // memoized above, so they only "fire" (restart) when lastMove/checkSquare
  // actually change value — not on unrelated re-renders (e.g. clock ticks).
  const shakeStyle = useMemo(() => {
    if (!cinematicActive || !lastMove?.captured) return null;
    return { animation: `cinematic-shake ${effectiveSlowMotion ? 600 : 300}ms ease-out` };
  }, [cinematicActive, lastMove, effectiveSlowMotion]);

  const flashStyle = useMemo(() => {
    if (!cinematicActive || !checkSquare) return { opacity: 0 };
    return { animation: `cinematic-check-flash ${effectiveSlowMotion ? 560 : 280}ms ease-out forwards` };
  }, [cinematicActive, checkSquare, effectiveSlowMotion]);

  const options = {
    id,
    position,
    boardOrientation,
    allowDragging,
    animationDurationInMs: effectiveSlowMotion ? 400 : 200,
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
    // Only wired up when a badge is actually requested (Analysis view) — every
    // other board keeps the library's default square rendering untouched.
    ...(moveQualityBadge
      ? {
          squareRenderer: ({ square, children }) => (
            <div style={{ width: "100%", height: "100%", position: "relative", ...squareStyles[square] }}>
              {children}
              {moveQualityBadge.square === square && <MoveQualityBadge tag={moveQualityBadge.tag} />}
            </div>
          ),
        }
      : {}),
  };

  return (
    <div
      className={cinematicActive ? "cinematic-scope" : undefined}
      style={{ width: "100%", maxWidth, margin: "0 auto", position: "relative", ...shakeStyle }}
    >
      <Chessboard options={options} />
      {cinematicActive && <div className="cinematic-check-flash-overlay" style={flashStyle} aria-hidden="true" />}
    </div>
  );
}
