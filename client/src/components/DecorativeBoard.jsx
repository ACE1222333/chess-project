import ChessPieceIcon from "./chessPieceIcons.jsx";

const LIGHT = "#E4D9C4";
const DARK = "#8B6F4E";
const BLACK_PIECE = "#2A241C";
const WHITE_PIECE = "#EDE6DA";
const BACK_RANK = ["r", "n", "b", "q", "k", "b", "n", "r"];

/**
 * Purely decorative 8x8 board used on marketing/setup screens (Landing,
 * Dashboard, Local Play) — a real starting position rendered with the app's
 * own minimal piece glyphs (chessPieceIcons.jsx), not an interactive board.
 */
export default function DecorativeBoard({ cellSize = 20, shadow = true }) {
  const cells = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const bg = (row + col) % 2 === 0 ? LIGHT : DARK;
      let pieceType = null;
      let pieceColor = null;
      if (row === 0 || row === 7) {
        pieceType = BACK_RANK[col];
        pieceColor = row === 0 ? BLACK_PIECE : WHITE_PIECE;
      } else if (row === 1 || row === 6) {
        pieceType = "p";
        pieceColor = row === 1 ? BLACK_PIECE : WHITE_PIECE;
      }
      cells.push({ key: `${row}-${col}`, bg, pieceType, pieceColor });
    }
  }

  return (
    <div
      aria-hidden="true"
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(8, ${cellSize}px)`,
        gridTemplateRows: `repeat(8, ${cellSize}px)`,
        border: "1px solid var(--border-strong)",
        boxShadow: shadow ? "0 20px 60px rgba(0, 0, 0, 0.45)" : "none",
      }}
    >
      {cells.map((cell) => (
        <div
          key={cell.key}
          style={{
            width: cellSize,
            height: cellSize,
            background: cell.bg,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {cell.pieceType && (
            <ChessPieceIcon
              type={cell.pieceType}
              size={Math.round(cellSize * (cell.pieceType === "p" ? 0.62 : 0.8))}
              color={cell.pieceColor}
            />
          )}
        </div>
      ))}
    </div>
  );
}
