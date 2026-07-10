import { useEffect, useMemo, useRef, useState } from "react";

import { useChessGame } from "../hooks/useChessGame.js";
import { useSettings } from "../context/SettingsContext.jsx";
import ChessBoard from "../components/ChessBoard.jsx";
import GameEndModal from "../components/GameEndModal.jsx";
import MoveHistory from "../components/MoveHistory.jsx";
import PlayerBar from "../components/PlayerBar.jsx";
import BoardControls from "../components/BoardControls.jsx";
import OpeningLabel from "../components/OpeningLabel.jsx";
import BackLink from "../components/BackLink.jsx";
import BrandMark from "../components/BrandMark.jsx";
import DecorativeBoard from "../components/DecorativeBoard.jsx";
import { computeMaterial } from "../utils/material.js";
import { resolveMoveSound } from "../utils/moveSound.js";
import { findCheckSquareFromFen } from "../utils/checkSquare.js";

const PROMOTION_PIECES = [
  { code: "q", label: "Queen" },
  { code: "r", label: "Rook" },
  { code: "b", label: "Bishop" },
  { code: "n", label: "Knight" },
];

const TIME_CONTROLS = [
  { value: "3", label: "3 min" },
  { value: "10", label: "10 min" },
  { value: "30", label: "30 min" },
  { value: "unlimited", label: "No limit" },
];

const SIDES = [
  { value: "white", label: "White" },
  { value: "random", label: "Random" },
  { value: "black", label: "Black" },
];

export default function LocalPlay() {
  const { fen, makeMove, legalMovesFrom, reset, undo, redo, canRedo, history, status } =
    useChessGame();
  const { playSound, slowMotion } = useSettings();

  const [phase, setPhase] = useState("setup"); // "setup" | "playing"
  const [timeControl, setTimeControl] = useState("10");
  const [side, setSide] = useState("random");

  const [orientation, setOrientation] = useState("white");
  const [pending, setPending] = useState(null);
  const [lastMove, setLastMove] = useState(null);
  const [clocks, setClocks] = useState(null); // { w: ms, b: ms } | null (untimed)
  const [timeoutWinner, setTimeoutWinner] = useState(null); // 'w' | 'b' | null
  const [modalDismissed, setModalDismissed] = useState(false);

  const material = useMemo(() => computeMaterial(fen), [fen]);
  const checkSquare = useMemo(() => findCheckSquareFromFen(fen), [fen]);
  const gameOver = status.isGameOver || !!timeoutWinner;

  // Debit the side-to-move's clock once a second, restarting whenever the
  // turn flips (each move) or the game ends. Untimed games never start this.
  useEffect(() => {
    if (phase !== "playing" || timeControl === "unlimited" || gameOver) return;
    const turn = status.turn;
    const id = setInterval(() => {
      setClocks((prev) => (prev ? { ...prev, [turn]: Math.max(0, prev[turn] - 250) } : prev));
    }, 250);
    return () => clearInterval(id);
  }, [phase, timeControl, status.turn, gameOver]);

  // Separate watcher for a clock crossing zero, decoupled from the tick
  // interval above so it only fires once per flag-fall.
  useEffect(() => {
    if (!clocks || timeoutWinner || status.isGameOver) return;
    if (clocks.w <= 0) {
      setTimeoutWinner("b");
      playSound("game-end");
    } else if (clocks.b <= 0) {
      setTimeoutWinner("w");
      playSound("game-end");
    }
  }, [clocks, timeoutWinner, status.isGameOver, playSound]);

  // Low-time warning: soft tick once when either side's clock first drops
  // below 1 minute. Tracked per color so flipping turns doesn't re-arm it.
  const minuteWarnedRef = useRef({ w: false, b: false });
  useEffect(() => {
    if (!clocks) return;
    for (const color of ["w", "b"]) {
      const live = clocks[color];
      if (live <= 60000 && live > 0 && !minuteWarnedRef.current[color]) {
        minuteWarnedRef.current[color] = true;
        playSound("lowtime");
      } else if (live > 60500) {
        minuteWarnedRef.current[color] = false;
      }
    }
  }, [clocks, playSound]);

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
    if (gameOver) return false;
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

  function startGame() {
    const resolvedSide = side === "random" ? (Math.random() < 0.5 ? "white" : "black") : side;
    setOrientation(resolvedSide);
    setClocks(timeControl === "unlimited" ? null : { w: Number(timeControl) * 60000, b: Number(timeControl) * 60000 });
    setTimeoutWinner(null);
    setPending(null);
    setLastMove(null);
    setModalDismissed(false);
    reset();
    setPhase("playing");
  }

  function handleNewGame() {
    setPending(null);
    setLastMove(null);
    setTimeoutWinner(null);
    setClocks(null);
    reset();
    setPhase("setup");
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

  const header = (
    <header className="app-header narrow">
      <BackLink to="/dashboard">Dashboard</BackLink>
      <span className="app-wordmark">
        <BrandMark size={18} /> AcesChessPlayground
      </span>
    </header>
  );

  if (phase === "setup") {
    return (
      <div className="dashboard">
        {header}
        <div className="dashboard-body" style={{ maxWidth: 1180 }}>
          <div className="setup-grid">
            <div>
              <div className="eyebrow" style={{ marginBottom: 12 }}>Local Play</div>
              <h1 className="setup-headline">
                Two players.
                <br />
                One screen.
              </h1>
              <p className="hero-sub" style={{ marginBottom: 32 }}>
                Set up an over-the-board game — pick a time control and who plays first, then hand off the device.
              </p>

              <div className="setup-card">
                <div className="setup-card-label">Time control</div>
                <div className="chip-row" style={{ marginBottom: 24 }}>
                  {TIME_CONTROLS.map((tc) => (
                    <button
                      key={tc.value}
                      className={`chip${timeControl === tc.value ? " active" : ""}`}
                      onClick={() => setTimeControl(tc.value)}
                    >
                      {tc.label}
                    </button>
                  ))}
                </div>

                <div className="setup-card-label">Play as</div>
                <div className="chip-row" style={{ marginBottom: 26 }}>
                  {SIDES.map((s) => (
                    <button
                      key={s.value}
                      className={`chip side-chip${side === s.value ? " active" : ""}`}
                      onClick={() => setSide(s.value)}
                    >
                      {s.value !== "random" && (
                        <span
                          className="side-dot"
                          style={{
                            background: s.value === "white" ? "#EDE6DA" : "#2A241C",
                            border: "1px solid var(--border-strong)",
                          }}
                        />
                      )}
                      {s.label}
                    </button>
                  ))}
                </div>

                <button className="btn-primary btn-block" onClick={startGame}>
                  Start game
                </button>
              </div>
            </div>

            <div className="setup-visual" style={{ display: "flex", justifyContent: "center" }}>
              <DecorativeBoard cellSize={36} />
            </div>
          </div>
        </div>
      </div>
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
      isTurn={status.turn === color && !gameOver}
      clockMs={clocks ? clocks[color] : null}
      clockActive={!!clocks && status.turn === color && !gameOver}
    />
  );

  const outcomeText = timeoutWinner
    ? `${timeoutWinner === "w" ? "White" : "Black"} wins on time`
    : status.outcome;
  const endResult = gameOver
    ? { winner: timeoutWinner || status.winner, reason: timeoutWinner ? "timeout" : status.reason }
    : null;

  return (
    <div className="page">
      {header}
      <h1 style={{ margin: "20px 0 0" }}>Local Play</h1>

      <div className={`status-banner${gameOver ? " over" : ""}`}>
        {gameOver ? outcomeText : `${turnLabel} to move${status.isCheck ? " — Check!" : ""}`}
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
            allowDragging={!gameOver && !pending}
            interactive={!gameOver && !pending}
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

          {gameOver && !modalDismissed && (
            <GameEndModal
              perspective={null}
              result={endResult}
              players={{ white: { name: "White" }, black: { name: "Black" } }}
              onRematch={startGame}
              rematchLabel="Rematch"
              onNewGame={handleNewGame}
              newGameLabel="New setup"
              onClose={() => setModalDismissed(true)}
            />
          )}
        </div>

        <div className="side-panel">
          <div className="panel-card">
            <OpeningLabel history={history} />
            <MoveHistory history={history} />
          </div>
          <div className="panel-card">
            <div className="control-grid" style={{ marginBottom: 8 }}>
              <button className="full" onClick={handleNewGame}>New setup</button>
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
