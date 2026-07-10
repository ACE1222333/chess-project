import { X, Check } from "lucide-react";

import { useReducedMotion } from "../lib/motion/useReducedMotion.js";

const REASON_TEXT = {
  checkmate: "by checkmate",
  resignation: "by resignation",
  timeout: "by timeout",
  "threefold repetition": "by threefold repetition",
  "insufficient material": "by insufficient material",
  "fifty-move rule": "by the 50-move rule",
  "draw agreement": "by agreement",
  stalemate: "by stalemate",
};

/**
 * chess.com-style result popup shown the moment a game ends. Absolutely
 * positioned within the (already position:relative) board column it's
 * rendered inside — not position:fixed — matching .promo-overlay's existing
 * containment pattern, so it stays in normal document flow.
 *
 * Props:
 *  - perspective: 'w' | 'b' | null — whose "you" the headline is framed
 *      from. null = neutral framing (Local Play pass-and-play has no single
 *      viewer, so it reads "White wins!" / "Black wins!" instead).
 *  - result: { winner: 'w'|'b'|null, reason, resultStr } | null
 *  - aborted: boolean — special-cased copy, no players/rating shown.
 *  - players: { white: {name, ratingDelta?}, black: {name, ratingDelta?} }
 *  - onRematch, rematchLabel, rematchDisabled (omit onRematch to hide it)
 *  - onNewGame, newGameLabel (omit onNewGame to hide it)
 *  - onAnalysis, analysisLabel (omit onAnalysis to hide it — only meaningful
 *      once the finished game has a DB row to open, e.g. Online Game only)
 *  - onClose — X button and backdrop click; never required before the
 *      actions above are usable.
 */
export default function GameEndModal({
  perspective = null,
  result,
  aborted = false,
  players,
  onRematch,
  rematchLabel = "Rematch",
  rematchDisabled = false,
  onNewGame,
  newGameLabel = "New game",
  onAnalysis,
  analysisLabel = "Analysis",
  onClose,
}) {
  const reducedMotion = useReducedMotion();
  const modalStyle = reducedMotion ? { animation: "none" } : undefined;

  if (aborted) {
    return (
      <div className="game-end-overlay" onClick={onClose}>
        <div className="game-end-modal" onClick={(e) => e.stopPropagation()} style={modalStyle}>
          {onClose && (
            <button className="game-end-close" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          )}
          <div className="game-end-headline">Game aborted</div>
          <div className="game-end-reason">Doesn&apos;t count toward rating or history.</div>
          {onNewGame && (
            <div className="game-end-actions">
              <button className="btn-primary" onClick={onNewGame}>{newGameLabel}</button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!result) return null;
  const { winner, reason } = result;

  const isWin = Boolean(perspective) && winner === perspective;
  const isLoss = Boolean(perspective) && Boolean(winner) && winner !== perspective;
  const headlineText = !winner
    ? "Draw"
    : isWin
      ? "You won!"
      : isLoss
        ? "You lost"
        : winner === "w"
          ? "White wins!"
          : "Black wins!";
  const headlineClass = isWin ? "win" : isLoss ? "loss" : "";
  const reasonText = REASON_TEXT[reason] || reason;

  const playerRow = (color) => {
    const p = players?.[color === "w" ? "white" : "black"];
    if (!p) return null;
    const isWinner = winner === color;
    const initial = (p.name || "?").charAt(0).toUpperCase();
    return (
      <div className={`game-end-player${isWinner ? " winner" : ""}`}>
        <div className="avatar-circle" style={{ width: 44, height: 44, fontSize: 16, position: "relative" }}>
          {initial}
          {isWinner && (
            <span
              style={{
                position: "absolute",
                bottom: -2,
                right: -2,
                background: "var(--success)",
                borderRadius: "50%",
                width: 16,
                height: 16,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "2px solid var(--bg-panel)",
              }}
            >
              <Check size={10} color="#1B1712" strokeWidth={3} />
            </span>
          )}
        </div>
        <span className="game-end-name">{p.name}</span>
        {p.ratingDelta != null && (
          <span className={p.ratingDelta >= 0 ? "rating-up" : "rating-down"} style={{ fontSize: 12 }}>
            {p.ratingDelta >= 0 ? `+${p.ratingDelta}` : p.ratingDelta}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="game-end-overlay" onClick={onClose}>
      <div
        className={`game-end-modal${isWin ? " win" : ""}`}
        onClick={(e) => e.stopPropagation()}
        style={modalStyle}
      >
        {onClose && (
          <button className="game-end-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        )}
        <div className={`game-end-headline${headlineClass ? ` ${headlineClass}` : ""}`}>{headlineText}</div>
        <div className="game-end-reason">{reasonText}</div>

        {players && (
          <div className="game-end-players">
            {playerRow("w")}
            <span className="game-end-vs">vs</span>
            {playerRow("b")}
          </div>
        )}

        {(onRematch || onNewGame || onAnalysis) && (
          <div className="game-end-actions">
            {(onRematch || onNewGame) && (
              <div className="game-end-actions-row">
                {onRematch && (
                  <button className="btn-primary" onClick={onRematch} disabled={rematchDisabled}>
                    {rematchLabel}
                  </button>
                )}
                {onNewGame && <button onClick={onNewGame}>{newGameLabel}</button>}
              </div>
            )}
            {onAnalysis && (
              <button className="btn-block" onClick={onAnalysis}>
                {analysisLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
