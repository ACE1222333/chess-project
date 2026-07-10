/**
 * Renders SAN move history in numbered pairs (1. e4 e5  2. Nf3 ...).
 *
 * Props:
 *  - history: array of SAN strings (from chess.js)
 *  - activeIndex (optional): number of half-moves currently shown; the move at
 *      ply i is highlighted when activeIndex === i + 1. Used by the replay viewer.
 *  - onMoveClick (optional): (ply) => void, where ply is the half-move count to
 *      jump to (i + 1). When provided, moves are clickable.
 *  - annotations (optional): { [ply]: { color, symbol } } move-quality tags.
 *  - variation (optional): { anchorPly, moves, activeVarIndex, onVarMoveClick }
 *      — a single explored branch off the main line, rendered indented right
 *      after the row it split from (Analysis.jsx only; unused elsewhere).
 *      `moves` is an array of { san }, 1-indexed by position for varIndex.
 */
function buildVariationRows(anchorPly, moves) {
  const firstPly = anchorPly + 1;
  const startsBlack = firstPly % 2 === 0;
  let num = Math.ceil(firstPly / 2);
  const rows = [];
  let i = 0;
  if (startsBlack) {
    rows.push({ number: num, blackOnly: true, white: null, black: { san: moves[0].san, varIndex: 1 } });
    i = 1;
    num++;
  }
  for (; i < moves.length; i += 2) {
    rows.push({
      number: num,
      white: { san: moves[i].san, varIndex: i + 1 },
      black: moves[i + 1] ? { san: moves[i + 1].san, varIndex: i + 2 } : null,
    });
    num++;
  }
  return rows;
}

export default function MoveHistory({
  history,
  activeIndex = null,
  onMoveClick,
  annotations = null,
  variation = null,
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
    if (!move) return <span className="movehist-cell" />;
    const isActive = activeIndex === move.ply;
    const ann = annotations ? annotations[move.ply] : null;
    return (
      <span
        className="movehist-cell"
        onClick={clickable ? () => onMoveClick(move.ply) : undefined}
        style={{
          cursor: clickable ? "pointer" : "default",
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

  const varClickable = typeof variation?.onVarMoveClick === "function";
  const varCell = (move) => {
    if (!move) return <span className="movehist-cell" />;
    const isActive = variation.activeVarIndex === move.varIndex;
    return (
      <span
        className="movehist-cell"
        onClick={varClickable ? () => variation.onVarMoveClick(move.varIndex) : undefined}
        style={{
          cursor: varClickable ? "pointer" : "default",
          background: isActive ? "rgba(216, 154, 92, 0.25)" : "transparent",
          color: isActive ? "var(--accent)" : "var(--text-secondary)",
          fontStyle: "italic",
          fontWeight: isActive ? 700 : 400,
        }}
      >
        {move.san}
      </span>
    );
  };

  const variationBlock = variation && variation.moves.length > 0 && (
    <li key="variation" style={{ display: "flex", gap: 6, padding: "4px 0 4px 20px", borderLeft: "2px solid var(--border)", marginLeft: 6 }}>
      <span style={{ color: "var(--text-tertiary)", flexShrink: 0 }}>↳</span>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {buildVariationRows(variation.anchorPly, variation.moves).map((row, i) => (
          <div key={i} style={{ display: "flex", gap: 8 }}>
            <span style={{ width: 34, color: "var(--text-tertiary)", fontStyle: "italic" }}>
              {row.number}
              {row.blackOnly ? "…" : "."}
            </span>
            {varCell(row.white)}
            {varCell(row.black)}
          </div>
        ))}
      </div>
    </li>
  );

  const anchorRowIndex =
    variation && variation.moves.length > 0
      ? variation.anchorPly === 0
        ? -1
        : Math.floor((variation.anchorPly - 1) / 2)
      : null;

  const items = [];
  if (anchorRowIndex === -1) items.push(variationBlock);
  rows.forEach((row, i) => {
    items.push(
      <li key={`row-${row.number}`} style={{ display: "flex", gap: 8, padding: "2px 0" }}>
        <span style={{ width: 28, color: "var(--text-secondary)" }}>{row.number}.</span>
        {cell(row.white)}
        {cell(row.black)}
      </li>
    );
    if (anchorRowIndex === i) items.push(variationBlock);
  });

  return (
    <div style={{ minWidth: 200 }}>
      <h3 style={{ marginTop: 0 }}>Moves</h3>
      {rows.length === 0 && !variation && <p style={{ color: "var(--text-secondary)" }}>No moves yet.</p>}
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
        {items}
      </ol>
    </div>
  );
}
