import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { Chess } from "chess.js";

import ChessBoard from "../components/ChessBoard.jsx";
import MoveHistory from "../components/MoveHistory.jsx";
import BoardControls from "../components/BoardControls.jsx";
import BackLink from "../components/BackLink.jsx";
import { apiGetGame } from "../api/games.js";
import { createEngine } from "../engine/stockfish.js";
import { useSettings } from "../context/SettingsContext.jsx";
import { resolveMoveSound } from "../utils/moveSound.js";
import { findCheckSquareFromFen } from "../utils/checkSquare.js";
import {
  toWhiteScore,
  formatEval,
  winPercent,
  classifyMove,
  moveAccuracy,
  averageAccuracy,
  TAG_META,
} from "../analysis/evaluation.js";
import { detectOpening } from "../analysis/openings.js";

const DEPTH = 12;
const START_FEN = new Chess().fen();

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
    moves.push({
      from: m.from,
      to: m.to,
      promotion: m.promotion || "",
      flags: m.flags,
      isCheck: replay.isCheck(),
      isCheckmate: replay.isCheckmate(),
      isGameOver: replay.isGameOver(),
    });
    fens.push(replay.fen());
  }
  return { sans, fens, moves };
}

function EvalBar({ whiteScore }) {
  const pct = whiteScore == null ? 50 : winPercent(whiteScore);
  return (
    <div style={{ width: 22, height: 400, background: "var(--bg-app)", borderRadius: 4, overflow: "hidden", position: "relative", border: "1px solid var(--border)" }}>
      <div style={{ position: "absolute", bottom: 0, width: "100%", height: `${pct}%`, background: "var(--text-primary)", transition: "height 0.2s" }} />
      <div style={{ position: "absolute", top: "50%", width: "100%", borderTop: "1px solid var(--border)" }} />
    </div>
  );
}

export default function Analysis() {
  const { id } = useParams();
  const { playSound, slowMotion } = useSettings();
  const [game, setGame] = useState(null);
  const [error, setError] = useState(null);
  const [index, setIndex] = useState(0);
  const [flip, setFlip] = useState(false);

  // Analysis results, filled progressively.
  const [evals, setEvals] = useState([]); // white-centric number per position
  const [bests, setBests] = useState([]); // uci best move per position
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [engineError, setEngineError] = useState(null);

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

  // Run Stockfish over every position, progressively.
  useEffect(() => {
    if (!game || fens.length === 0) return;
    let cancelled = false;
    let engine;
    try {
      engine = createEngine();
    } catch (e) {
      setEngineError("Stockfish failed to load: " + e.message);
      return;
    }
    const evalArr = new Array(fens.length).fill(null);
    const bestArr = new Array(fens.length).fill(null);
    setProgress({ done: 0, total: fens.length });

    (async () => {
      try {
        await engine.init();
        for (let i = 0; i < fens.length; i++) {
          if (cancelled) return;
          const fen = fens[i];
          const sideToMove = fen.split(" ")[1];
          const { score, bestMove } = await engine.evaluate(fen, DEPTH);
          if (cancelled) return;
          evalArr[i] = toWhiteScore(score, sideToMove);
          bestArr[i] = bestMove;
          setEvals([...evalArr]);
          setBests([...bestArr]);
          setProgress({ done: i + 1, total: fens.length });
        }
      } catch (e) {
        if (!cancelled) setEngineError("Analysis error: " + e.message);
      }
    })();

    return () => {
      cancelled = true;
      engine?.destroy();
    };
  }, [game, fens]);

  const last = fens.length - 1;
  const go = useCallback(
    (t) => {
      const newIndex = Math.min(last, Math.max(0, t ?? index));
      if (newIndex === index) return;
      if (newIndex > index) {
        const mv = moves[newIndex - 1];
        playSound(resolveMoveSound({ flags: mv.flags, isCheck: mv.isCheck, isGameOver: mv.isGameOver }));
      } else {
        playSound("undo");
      }
      setIndex(newIndex);
    },
    [last, index, moves, playSound]
  );
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowLeft") go(index - 1);
      if (e.key === "ArrowRight") go(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  // Per-move tags + accuracies (computed once evals are available for i and i+1).
  const { annotations, whiteAcc, blackAcc } = useMemo(() => {
    const ann = {};
    const wAcc = [];
    const bAcc = [];
    for (let i = 0; i < moves.length; i++) {
      if (evals[i] == null || evals[i + 1] == null) continue;
      const moverColor = i % 2 === 0 ? "w" : "b";
      const playedUci = moves[i].from + moves[i].to + (moves[i].promotion || "");
      const tag = classifyMove({
        beforeWhite: evals[i],
        afterWhite: evals[i + 1],
        moverColor,
        playedUci,
        bestUci: bests[i],
      });
      ann[i + 1] = TAG_META[tag];
      const acc = moveAccuracy(evals[i], evals[i + 1], moverColor);
      (moverColor === "w" ? wAcc : bAcc).push(acc);
    }
    return { annotations: ann, whiteAcc: averageAccuracy(wAcc), blackAcc: averageAccuracy(bAcc) };
  }, [moves, evals, bests]);

  const opening = useMemo(() => detectOpening(sans), [sans]);

  if (error) {
    return (
      <div className="page-narrow">
        <p className="error-text">{error}</p>
        <BackLink to="/history">Back to history</BackLink>
      </div>
    );
  }
  if (!game) return <p className="center" style={{ padding: 40 }}>Loading…</p>;

  const orientation = flip ? "black" : "white";
  const lastMove =
    index > 0 ? { ...moves[index - 1], captured: /[ce]/.test(moves[index - 1].flags || "") } : null;
  const checkSquare = findCheckSquareFromFen(fens[index]);
  const checkmate = index > 0 && !!moves[index - 1].isCheckmate;
  const currentScore = evals[index];
  // Best-move arrow for the current position (if analyzed and a move remains).
  const bestUci = bests[index];
  const arrows =
    bestUci && bestUci.length >= 4 && index < last
      ? [{ startSquare: bestUci.slice(0, 2), endSquare: bestUci.slice(2, 4), color: "#6FA88A" }]
      : null;

  const analyzing = progress.total > 0 && progress.done < progress.total;

  return (
    <div className="page">
      <div className="spread">
        <h1 style={{ margin: 0 }}>Analysis</h1>
        <BackLink to="/history">History</BackLink>
      </div>
      <p className="muted" style={{ marginTop: 4 }}>
        <strong>{game.white}</strong> vs <strong>{game.black}</strong> — {game.result}
        {opening && <> · {opening.name} <span className="muted">({opening.eco})</span></>}
      </p>

      {engineError && <p className="error-text">{engineError}</p>}
      <div className="status-banner">
        {analyzing ? (
          <>Analyzing with Stockfish… {progress.done}/{progress.total}</>
        ) : (
          <>
            Accuracy — White: <strong>{whiteAcc ?? "…"}%</strong> · Black:{" "}
            <strong>{blackAcc ?? "…"}%</strong>
          </>
        )}
      </div>

      <div className="game-layout">
        <div className="board-col" style={{ display: "flex", gap: 10 }}>
          <EvalBar whiteScore={currentScore} />
          <div style={{ flex: 1 }}>
            <ChessBoard
              position={fens[index]}
              lastMove={lastMove}
              checkSquare={checkSquare}
              checkmate={checkmate}
              slowMotion={slowMotion}
              arrows={arrows}
              boardOrientation={orientation}
              allowDragging={false}
              interactive={false}
              id="analysis-board"
            />
            <div className="center" style={{ marginTop: 6, fontFamily: "monospace", fontSize: 18 }}>
              {currentScore != null ? formatEval(currentScore) : "…"}
            </div>
            <div className="control-grid" style={{ marginTop: 8, justifyContent: "center" }}>
              <button onClick={() => go(0)} disabled={index === 0}>⏮</button>
              <button onClick={() => go(index - 1)} disabled={index === 0}>◀</button>
              <button onClick={() => go(index + 1)} disabled={index === last}>▶</button>
              <button onClick={() => go(last)} disabled={index === last}>⏭</button>
              <button onClick={() => setFlip((f) => !f)}>Flip</button>
            </div>
            <p className="center muted" style={{ fontSize: 12 }}>Move {index} / {last} · ← / → keys</p>
          </div>
        </div>

        <div className="side-panel">
          <div className="panel-card">
            <MoveHistory
              history={sans}
              activeIndex={index}
              onMoveClick={go}
              annotations={annotations}
            />
          </div>
          <div className="panel-card">
            <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Move quality</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: 12 }}>
              {Object.entries(TAG_META).map(([tag, meta]) => (
                <span key={tag} style={{ color: meta.color }}>
                  {meta.symbol || "•"} {tag}
                </span>
              ))}
            </div>
          </div>
          <div className="panel-card">
            <BoardControls />
            <Link to={`/replay/${id}`} className="muted" style={{ fontSize: 13 }}>Open in replay viewer →</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
