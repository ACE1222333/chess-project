import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useChessGame } from "../hooks/useChessGame.js";
import { useSettings } from "../context/SettingsContext.jsx";
import ChessBoard from "../components/ChessBoard.jsx";
import MoveHistory from "../components/MoveHistory.jsx";
import PlayerBar from "../components/PlayerBar.jsx";
import BoardControls from "../components/BoardControls.jsx";
import OpeningLabel from "../components/OpeningLabel.jsx";
import BackLink from "../components/BackLink.jsx";
import { computeMaterial } from "../utils/material.js";
import { resolveMoveSound } from "../utils/moveSound.js";
import { findCheckSquareFromFen } from "../utils/checkSquare.js";

const PROMOTION_PIECES = [
  { code: "q", label: "Queen" },
  { code: "r", label: "Rook" },
  { code: "b", label: "Bishop" },
  { code: "n", label: "Knight" },
];

export default function LocalPlay() {
  const { fen, makeMove, legalMovesFrom, reset, undo, redo, canRedo, history, status } =
    useChessGame();
  const { playSound, slowMotion } = useSettings();
  const [orientation, setOrientation] = useState("white");
  const [pending, setPending] = useState(null);
  const [lastMove, setLastMove] = useState(null);

  const material = useMemo(() => computeMaterial(fen), [fen]);
  const checkSquare = useMemo(() => findCheckSquareFromFen(fen), [fen]);

  function applyMove(move) {
    const info = makeMove(move);
    if (!info) return false;
    setLastMove({ from: info.from, to: info.to, captured: !!info.captured });
    playSound(
      resolveMoveSound({
        flags: info.flags,
        isCheck: info.isCheck,
        isGameOver: info.isGameOver,
      })
    );
    return true;
  }

  function handleMove(from, to) {
    if (status.isGameOver) return false;
    const candidate = legalMovesFrom(from).find((m) => m.to === to);
    if (!candidate) return false;
    if (candidate.promotion) {
      setPending({ from, to });
      return false;
    }
    return applyMove({ from, to });
  }

  function choosePromotion(piece) {
    if (pending) {
      applyMove({ from: pending.from, to: pending.to, promotion: piece });
      setPending(null);
    }
  }

  function handleNewGame() {
    setPending(null);
    setLastMove(null);
    reset();
  }

  function handleUndo() {
    const undone = undo();
    if (!undone) return;
    setPending(null);
    setLastMove(null);
    playSound("undo");
  }

  function handleRedo() {
    const info = redo();
    if (!info) return;
    setLastMove({ from: info.from, to: info.to, captured: !!info.captured });
    playSound(
      resolveMoveSound({
        flags: info.flags,
        isCheck: info.isCheck,
        isGameOver: info.isGameOver,
      })
    );
  }

  const turnLabel = status.turn === "w" ? "White" : "Black";
  const topColor = orientation === "white" ? "b" : "w";
  const bottomColor = orientation === "white" ? "w" : "b";
  const bar = (color) => (
    <PlayerBar
      name={color === "w" ? "White" : "Black"}
      color={color}
      material={material}
      isTurn={status.turn === color && !status.isGameOver}
    />
  );

  return (
    <div className="page">
      <div className="spread">
        <h1 style={{ margin: 0 }}>Local Play</h1>
        <BackLink to="/dashboard">Dashboard</BackLink>
      </div>
      <p className="muted" style={{ marginTop: 4 }}>
        Two players, one screen. All rules enforced.
      </p>

      <div className={`status-banner${status.isGameOver ? " over" : ""}`}>
        {status.isGameOver
          ? status.outcome
          : `${turnLabel} to move${status.isCheck ? " — Check!" : ""}`}
      </div>

      <div className="game-layout">
        <div className="board-col" style={{ position: "relative" }}>
          {bar(topColor)}
          <ChessBoard
            position={fen}
            onMove={handleMove}
            getLegalMoves={legalMovesFrom}
            lastMove={lastMove}
            checkSquare={checkSquare}
            checkmate={status.isCheckmate}
            slowMotion={slowMotion}
            boardOrientation={orientation}
            allowDragging={!status.isGameOver && !pending}
            interactive={!status.isGameOver && !pending}
            id="local-board"
          />
          {bar(bottomColor)}

          {pending && (
            <div className="promo-overlay">
              <div className="card center">
                <p style={{ marginTop: 0 }}>Promote to:</p>
                <div className="control-grid">
                  {PROMOTION_PIECES.map((p) => (
                    <button key={p.code} onClick={() => choosePromotion(p.code)}>
                      {p.label}
                    </button>
                  ))}
                </div>
                <button className="btn-sm" style={{ marginTop: 10 }} onClick={() => setPending(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="side-panel">
          <div className="panel-card">
            <OpeningLabel history={history} />
            <MoveHistory history={history} />
          </div>
          <div className="panel-card">
            <div className="control-grid" style={{ marginBottom: 8 }}>
              <button className="full" onClick={handleNewGame}>New game</button>
              <button onClick={handleUndo} disabled={history.length === 0}>Undo</button>
              <button onClick={handleRedo} disabled={!canRedo}>Redo</button>
              <button onClick={() => setOrientation((o) => (o === "white" ? "black" : "white"))}>
                Flip board
              </button>
            </div>
            <BoardControls />
          </div>
        </div>
      </div>
    </div>
  );
}
