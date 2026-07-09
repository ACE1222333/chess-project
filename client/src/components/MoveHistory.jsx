/**
 * Renders SAN move history in numbered pairs (1. e4 e5  2. Nf3 ...).
 *
 * Props:
 *  - history: array of SAN strings (from chess.js)
 *  - activeIndex (optional): number of half-moves currently shown; the move at
 *      ply i is highlighted when activeIndex === i + 1. Used by the replay viewer.
 *  - onMoveClick (optional): (ply) => void, where ply is the half-move count to
 *      jump to (i + 1). When provided, moves are clickable.
 */
export default function MoveHistory({
  history,
  activeIndex = null,
  onMoveClick,
  annotations = null,
}) {
  const rows = [];
  for (let i = 0; i < history.length; i += 2) {
    rows.push({
      number: i / 2 + 1,
      white: { san: history[i], ply: i + 1 },
      black: history[i + 1] ? { san: history[i + 1], ply: i + 2 } : null,
    });
  }

  const clickable = typeof onMoveClick === "function";

  const cell = (move) => {
    if (!move) return <span style={{ width: 72 }} />;
    const isActive = activeIndex === move.ply;
    const ann = annotations ? annotations[move.ply] : null;
    return (
      <span
        onClick={clickable ? () => onMoveClick(move.ply) : undefined}
        style={{
          width: 72,
          cursor: clickable ? "pointer" : "default",
          padding: "0 4px",
          borderRadius: 4,
          background: isActive ? "var(--accent)" : "transparent",
          color: isActive ? "var(--bg-app)" : "inherit",
          fontWeight: isActive ? 700 : 400,
        }}
      >
        {move.san}
        {ann && (
          <span style={{ color: isActive ? "var(--bg-app)" : ann.color, marginLeft: 3, fontWeight: 700 }}>
            {ann.symbol}
          </span>
        )}
      </span>
    );
  };

  return (
    <div style={{ minWidth: 200 }}>
      <h3 style={{ marginTop: 0 }}>Moves</h3>
      {rows.length === 0 && <p style={{ color: "var(--text-secondary)" }}>No moves yet.</p>}
      <ol
        style={{
          listStyle: "none",
          padding: 0,
          margin: 0,
          maxHeight: 400,
          overflowY: "auto",
          fontFamily: "monospace",
        }}
      >
        {rows.map((row) => (
          <li key={row.number} style={{ display: "flex", gap: 8, padding: "2px 0" }}>
            <span style={{ width: 28, color: "var(--text-secondary)" }}>{row.number}.</span>
            {cell(row.white)}
            {cell(row.black)}
          </li>
        ))}
      </ol>
    </div>
  );
}
