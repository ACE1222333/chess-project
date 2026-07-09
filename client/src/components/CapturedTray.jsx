import { defaultPieces } from "react-chessboard";

const ORDER = ["q", "r", "b", "n", "p"];

function PieceIcon({ code, size = 18 }) {
  const Render = defaultPieces[code];
  if (!Render) return null;
  return (
    <span style={{ display: "inline-flex", width: size, height: size }}>
      <Render svgStyle={{ width: "100%", height: "100%" }} />
    </span>
  );
}

/**
 * Small tray of pieces a player has captured, plus material advantage (+N).
 *  - ownerColor: 'w' | 'b' — whose captures these are
 *  - captured: { q,r,b,n,p } counts (opponent-colored pieces)
 *  - advantage: number (>0 to display)
 */
export default function CapturedTray({ ownerColor, captured, advantage }) {
  const iconColor = ownerColor === "w" ? "b" : "w"; // captured pieces are enemy-colored
  const icons = [];
  for (const t of ORDER) {
    const n = captured[t] || 0;
    for (let i = 0; i < n; i++) {
      icons.push(<PieceIcon key={`${t}${i}`} code={iconColor + t.toUpperCase()} />);
    }
  }
  return (
    <span className="captured-tray">
      {icons}
      {advantage > 0 && <span className="adv">+{advantage}</span>}
    </span>
  );
}
