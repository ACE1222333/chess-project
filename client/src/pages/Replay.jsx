import { useEffect, useMemo, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { Chess } from "chess.js";

import ChessBoard from "../components/ChessBoard.jsx";
import MoveHistory from "../components/MoveHistory.jsx";
import PlayerBar from "../components/PlayerBar.jsx";
import BoardControls from "../components/BoardControls.jsx";
import OpeningLabel from "../components/OpeningLabel.jsx";
import { computeMaterial } from "../utils/material.js";
import { apiGetGame } from "../api/games.js";

const START_FEN = new Chess().fen();

/** Parse a PGN into sans, fens (per ply), and move squares (from/to per ply). */
function parsePgn(pgn) {
  const parser = new Chess();
  try {
    parser.loadPgn(pgn || "");
  } catch {
    return { sans: [], fens: [START_FEN], moves: [] };
  }
  const sans = parser.history();
  const replay = new Chess();
  const fens = [replay.fen()];
  const moves = [];
  for (const san of sans) {
    const m = replay.move(san);
    moves.push({ from: m.from, to: m.to });
    fens.push(replay.fen());
  }
  return { sans, fens, moves };
}

export default function Replay() {
  const { id } = useParams();
  const [game, setGame] = useState(null);
  const [error, setError] = useState(null);
  const [index, setIndex] = useState(0);
  const [flip, setFlip] = useState(false);

  useEffect(() => {
    apiGetGame(id)
      .then((data) => {
        setGame(data.game);
        setIndex(0);
      })
      .catch((err) => setError(err.message));
  }, [id]);

  const { sans, fens, moves } = useMemo(
    () => (game ? parsePgn(game.pgn) : { sans: [], fens: [START_FEN], moves: [] }),
    [game]
  );

  const last = fens.length - 1;
  const go = useCallback(
    (target) => setIndex((i) => Math.min(last, Math.max(0, target ?? i))),
    [last]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      if (e.key === "ArrowRight") setIndex((i) => Math.min(last, i + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);

  const material = useMemo(() => computeMaterial(fens[index]), [fens, index]);

  if (error) {
    return (
      <div className="page-narrow">
        <p className="error-text">{error}</p>
        <Link to="/history">← Back to history</Link>
      </div>
    );
  }
  if (!game) return <p className="center" style={{ padding: 40 }}>Loading…</p>;

  const orientation = flip ? "black" : "white";
  const lastMove = index > 0 ? moves[index - 1] : null;
  const topColor = orientation === "white" ? "b" : "w";
  const bottomColor = orientation === "white" ? "w" : "b";
  const nameFor = (c) => (c === "w" ? game.white : game.black);
  const bar = (color) => (
    <PlayerBar name={nameFor(color)} color={color} material={material} />
  );

  return (
    <div className="page">
      <div className="spread">
        <h1 style={{ margin: 0 }}>Replay</h1>
        <Link to="/history">← History</Link>
      </div>
      <p className="muted" style={{ marginTop: 4 }}>
        <strong>{game.white}</strong> (White) vs <strong>{game.black}</strong> (Black) — {game.result} · {game.timeControl}
      </p>

      <div className="game-layout">
        <div className="board-col">
          {bar(topColor)}
          <ChessBoard
            position={fens[index]}
            lastMove={lastMove}
            boardOrientation={orientation}
            allowDragging={false}
            interactive={false}
            id="replay-board"
          />
          {bar(bottomColor)}

          <div className="control-grid" style={{ marginTop: 12, justifyContent: "center" }}>
            <button onClick={() => go(0)} disabled={index === 0}>⏮</button>
            <button onClick={() => go(index - 1)} disabled={index === 0}>◀ Prev</button>
            <button onClick={() => go(index + 1)} disabled={index === last}>Next ▶</button>
            <button onClick={() => go(last)} disabled={index === last}>⏭</button>
            <button onClick={() => setFlip((f) => !f)}>Flip</button>
          </div>
          <p className="center muted" style={{ fontSize: 12 }}>
            Move {index} / {last} · use ← / → arrow keys
          </p>
        </div>

        <div className="side-panel">
          <div className="panel-card">
            <OpeningLabel history={sans} />
            <MoveHistory history={sans} activeIndex={index} onMoveClick={(ply) => setIndex(ply)} />
          </div>
          <div className="panel-card">
            <BoardControls />
          </div>
        </div>
      </div>
    </div>
  );
}
