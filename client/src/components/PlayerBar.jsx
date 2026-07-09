import CapturedTray from "./CapturedTray.jsx";

export function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Player info bar (avatar placeholder + name + captured tray + optional clock),
 * as seen above/below the board on chess.com / lichess.
 *
 * Props:
 *  - name, color ('w'|'b'), material (from computeMaterial)
 *  - clockMs (optional), clockActive, isTurn, connected (default true), you
 */
export default function PlayerBar({
  name,
  color,
  material,
  clockMs = null,
  clockActive = false,
  isTurn = false,
  connected = true,
  you = false,
}) {
  const captured = color === "w" ? material.capturedByWhite : material.capturedByBlack;
  const advantage = color === "w" ? Math.max(0, material.diff) : Math.max(0, -material.diff);
  const initial = (name || "?").charAt(0).toUpperCase();

  return (
    <div className={`player-bar${isTurn ? " turn" : ""}`}>
      <div className="avatar">{initial}</div>
      <div className="player-meta">
        <div className="player-name">
          {name || "…waiting"}
          {you && <span className="you"> (you)</span>}
          {!connected && <span className="disconnected"> · offline</span>}
        </div>
        <CapturedTray ownerColor={color} captured={captured} advantage={advantage} />
      </div>
      {clockMs !== null && (
        <div className={`clock${clockActive ? " active" : ""}`}>{formatClock(clockMs)}</div>
      )}
    </div>
  );
}
