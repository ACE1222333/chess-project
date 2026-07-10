import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { Chess } from "chess.js";
import { Eye, EyeOff } from "lucide-react";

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
const PROMOTION_PIECES = [
  { code: "q", label: "Queen" },
  { code: "r", label: "Rook" },
  { code: "b", label: "Bishop" },
  { code: "n", label: "Knight" },
];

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
      piece: m.piece,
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
  const { playSound, slowMotion, showBestMoveArrow, toggleBestMoveArrow, showMoveQualityBadges, toggleMoveQualityBadges } =
    useSettings();
  const [game, setGame] = useState(null);
  const [error, setError] = useState(null);
  const [mainIndex, setMainIndex] = useState(0);
  const [flip, setFlip] = useState(false);

  // A single explored branch off the main line (null when purely browsing the
  // real game). Anchored implicitly at `mainIndex` at the moment it's created —
  // see the state-model writeup in the analysis-board plan for the full rules.
  const [variation, setVariation] = useState(null);
  const [variationIndex, setVariationIndex] = useState(0);
  const [pending, setPending] = useState(null); // { from, to } awaiting a promotion choice

  // Analysis results, filled progressively — the RECORDED game only.
  const [evals, setEvals] = useState([]); // white-centric number per position
  const [bests, setBests] = useState([]); // uci best move per position
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [engineError, setEngineError] = useState(null);

  // Progressive live evaluation of the explored variation, parallel to
  // `variation` (variationEvals[i] is the eval AFTER variation[i]) — a
  // separate engine so it never blocks/competes with the batch pass over the
  // recorded game. Reruns (from scratch) whenever the variation array itself
  // changes, same "progressive fill" shape as the batch effect below.
  const [variationEvals, setVariationEvals] = useState([]); // { score, bestMove }[] | null entries while pending
  const liveEngineRef = useRef(null);
  const liveEngineReadyRef = useRef(null);

  useEffect(() => {
    apiGetGame(id)
      .then((data) => {
        setGame(data.game);
        setMainIndex(0);
        setVariation(null);
        setVariationIndex(0);
      })
      .catch((err) => setError(err.message));
  }, [id]);

  const { sans, fens, moves } = useMemo(
    () => (game ? parsePgn(game.pgn) : { sans: [], fens: [START_FEN], moves: [] }),
    [game]
  );

  // Run Stockfish over every recorded position, progressively.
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

  // Terminate the live-exploration engine on unmount.
  useEffect(() => {
    return () => {
      liveEngineRef.current?.destroy();
    };
  }, []);

  const last = fens.length - 1;
  const inVariation = variation !== null;
  const currentFen = !inVariation
    ? fens[mainIndex]
    : variationIndex === 0
      ? fens[mainIndex]
      : variation[variationIndex - 1].fen;

  // Progressively evaluate every position in the explored variation (not just
  // the one currently shown) — same shape as the batch effect over the
  // recorded game, so stepping around an already-visited branch is instant
  // and move-quality badges become available for earlier variation moves too.
  useEffect(() => {
    if (!variation || variation.length === 0) {
      setVariationEvals([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        if (!liveEngineRef.current) {
          liveEngineRef.current = createEngine();
          liveEngineReadyRef.current = liveEngineRef.current.init();
        }
        await liveEngineReadyRef.current;
        if (cancelled) return;
        const results = new Array(variation.length).fill(null);
        setVariationEvals(results.slice());
        for (let i = 0; i < variation.length; i++) {
          if (cancelled) return;
          const fen = variation[i].fen;
          const sideToMove = fen.split(" ")[1];
          const { score, bestMove } = await liveEngineRef.current.evaluate(fen, DEPTH);
          if (cancelled) return;
          results[i] = { score: toWhiteScore(score, sideToMove), bestMove };
          setVariationEvals(results.slice());
        }
      } catch {
        /* ignore — eval bar / badges just stay on "no data yet" for this branch */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [variation]);

  // --- Navigation -----------------------------------------------------

  /** Jump directly to a main-line ply (⏮ / ⏭ / clicking a main-line move) — always discards the variation. */
  const go = useCallback(
    (target) => {
      const newIndex = Math.min(last, Math.max(0, target ?? mainIndex));
      setVariation(null);
      setVariationIndex(0);
      if (newIndex !== mainIndex) {
        if (newIndex > mainIndex) {
          const mv = moves[newIndex - 1];
          playSound(resolveMoveSound({ flags: mv.flags, isCheck: mv.isCheck, isGameOver: mv.isGameOver }));
        } else {
          playSound("undo");
        }
      }
      setMainIndex(newIndex);
    },
    [last, mainIndex, moves, playSound]
  );

  /** ◀ — step back within a variation, or out of it, or through the main line. */
  const stepBack = useCallback(() => {
    if (inVariation) {
      if (variationIndex > 0) {
        playSound("undo");
        setVariationIndex((n) => n - 1);
      } else {
        setVariation(null);
        setVariationIndex(0);
        if (mainIndex > 0) playSound("undo");
        setMainIndex((n) => Math.max(0, n - 1));
      }
      return;
    }
    go(mainIndex - 1);
  }, [inVariation, variationIndex, mainIndex, playSound, go]);

  /** ▶ — step forward within a variation, or through the main line. */
  const stepForward = useCallback(() => {
    if (inVariation) {
      if (variationIndex < variation.length) {
        const mv = variation[variationIndex];
        playSound(resolveMoveSound({ flags: mv.flags, isCheck: mv.isCheck, isGameOver: mv.isGameOver }));
        setVariationIndex((n) => n + 1);
      }
      return;
    }
    go(mainIndex + 1);
  }, [inVariation, variationIndex, variation, mainIndex, playSound, go]);

  /** Click a variation move in the list — stays inside the same branch. */
  const jumpToVariation = useCallback(
    (target) => {
      if (!variation) return;
      const clamped = Math.max(0, Math.min(variation.length, target));
      if (clamped === variationIndex) return;
      if (clamped > variationIndex) {
        const mv = variation[clamped - 1];
        playSound(resolveMoveSound({ flags: mv.flags, isCheck: mv.isCheck, isGameOver: mv.isGameOver }));
      } else {
        playSound("undo");
      }
      setVariationIndex(clamped);
    },
    [variation, variationIndex, playSound]
  );

  /** Snap back to the position being viewed before exploring started. */
  const resetToAnchor = useCallback(() => {
    if (!inVariation) return;
    setVariation(null);
    setVariationIndex(0);
    playSound("undo");
  }, [inVariation, playSound]);

  // Keyboard shortcuts via a "latest" ref so the listener never goes stale
  // without needing to re-subscribe on every render.
  const stepBackRef = useRef(stepBack);
  const stepForwardRef = useRef(stepForward);
  stepBackRef.current = stepBack;
  stepForwardRef.current = stepForward;
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowLeft") stepBackRef.current();
      if (e.key === "ArrowRight") stepForwardRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // --- Free move input (mirrors LocalPlay.jsx's pattern; self-contained) --

  const chessRef = useRef(new Chess());

  function getLegalMoves(square) {
    if (!currentFen) return [];
    chessRef.current.load(currentFen);
    return chessRef.current.moves({ square, verbose: true });
  }

  function applyUserMove(moveInput) {
    chessRef.current.load(currentFen);
    const result = chessRef.current.move(moveInput);
    if (!result) return false;
    const moveObj = {
      san: result.san,
      from: result.from,
      to: result.to,
      promotion: result.promotion || "",
      flags: result.flags,
      piece: result.piece,
      isCheck: chessRef.current.isCheck(),
      isCheckmate: chessRef.current.isCheckmate(),
      isGameOver: chessRef.current.isGameOver(),
      fen: chessRef.current.fen(),
    };

    if (!inVariation) {
      const recorded = moves[mainIndex];
      const recordedUci = recorded ? recorded.from + recorded.to + (recorded.promotion || "") : null;
      const playedUci = moveObj.from + moveObj.to + moveObj.promotion;
      if (recorded && recordedUci === playedUci) {
        playSound(resolveMoveSound({ flags: moveObj.flags, isCheck: moveObj.isCheck, isGameOver: moveObj.isGameOver }));
        setMainIndex(mainIndex + 1);
        return true;
      }
      setVariation([moveObj]);
      setVariationIndex(1);
    } else {
      setVariation((v) => [...v.slice(0, variationIndex), moveObj]);
      setVariationIndex((n) => n + 1);
    }
    playSound(resolveMoveSound({ flags: moveObj.flags, isCheck: moveObj.isCheck, isGameOver: moveObj.isGameOver }));
    return true;
  }

  function handleMove(from, to) {
    const candidate = getLegalMoves(from).find((m) => m.to === to);
    if (!candidate) return false;
    if (candidate.promotion) {
      setPending({ from, to });
      return false;
    }
    return applyUserMove({ from, to });
  }

  function choosePromotion(piece) {
    if (pending) {
      applyUserMove({ from: pending.from, to: pending.to, promotion: piece });
      setPending(null);
    }
  }

  // --- Per-move tags + accuracies (recorded game only; unaffected by exploration) --

  const { annotations, tagsByPly, whiteAcc, blackAcc } = useMemo(() => {
    const ann = {};
    const tags = {};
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
        afterFen: fens[i + 1],
        toSquare: moves[i].to,
        pieceType: moves[i].piece,
      });
      ann[i + 1] = TAG_META[tag];
      tags[i + 1] = tag;
      const acc = moveAccuracy(evals[i], evals[i + 1], moverColor);
      (moverColor === "w" ? wAcc : bAcc).push(acc);
    }
    return { annotations: ann, tagsByPly: tags, whiteAcc: averageAccuracy(wAcc), blackAcc: averageAccuracy(bAcc) };
  }, [moves, fens, evals, bests]);

  /** Move-quality tag for variation ply `vi` (1-indexed), or null if not yet analyzed. */
  function tagForVariationPly(vi) {
    if (!variation || vi < 1 || vi > variation.length) return null;
    const beforeWhite = vi === 1 ? evals[mainIndex] : variationEvals[vi - 2]?.score;
    const afterWhite = variationEvals[vi - 1]?.score;
    if (beforeWhite == null || afterWhite == null) return null; // not analyzed yet — no badge
    const beforeBestUci = vi === 1 ? bests[mainIndex] : variationEvals[vi - 2]?.bestMove;
    const firstMover = fens[mainIndex].split(" ")[1];
    const moverColor = (vi - 1) % 2 === 0 ? firstMover : firstMover === "w" ? "b" : "w";
    const mv = variation[vi - 1];
    return classifyMove({
      beforeWhite,
      afterWhite,
      moverColor,
      playedUci: mv.from + mv.to + mv.promotion,
      bestUci: beforeBestUci,
      afterFen: mv.fen,
      toSquare: mv.to,
      pieceType: mv.piece,
    });
  }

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
  const lastMoveRaw = inVariation
    ? variationIndex > 0
      ? variation[variationIndex - 1]
      : mainIndex > 0
        ? moves[mainIndex - 1]
        : null
    : mainIndex > 0
      ? moves[mainIndex - 1]
      : null;
  const lastMove = lastMoveRaw
    ? { from: lastMoveRaw.from, to: lastMoveRaw.to, captured: /[ce]/.test(lastMoveRaw.flags || "") }
    : null;
  const checkSquare = findCheckSquareFromFen(currentFen);
  const checkmate = !!lastMoveRaw?.isCheckmate;

  const currentScore = !inVariation
    ? evals[mainIndex] ?? null
    : variationIndex === 0
      ? evals[mainIndex] ?? null
      : variationEvals[variationIndex - 1]?.score ?? null;
  const bestUci = !inVariation
    ? bests[mainIndex] ?? null
    : variationIndex === 0
      ? bests[mainIndex] ?? null
      : variationEvals[variationIndex - 1]?.bestMove ?? null;
  const arrows =
    showBestMoveArrow && bestUci && bestUci.length >= 4
      ? [{ startSquare: bestUci.slice(0, 2), endSquare: bestUci.slice(2, 4), color: "#6FA88A" }]
      : null;

  // Move-quality badge for whatever move led to the currently-displayed
  // position — one at a time, matching the board (never stacked).
  const currentTag =
    !inVariation || variationIndex === 0 ? tagsByPly[mainIndex] || null : tagForVariationPly(variationIndex);
  const moveQualityBadge =
    showMoveQualityBadges && lastMoveRaw && currentTag ? { square: lastMoveRaw.to, tag: currentTag } : null;

  const analyzing = progress.total > 0 && progress.done < progress.total;
  const backDisabled = !inVariation && mainIndex === 0;
  const forwardDisabled = inVariation ? variationIndex === variation.length : mainIndex === last;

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
          <div style={{ flex: 1, position: "relative" }}>
            {inVariation && (
              <div className="eyebrow" style={{ color: "var(--accent)", marginBottom: 6, textAlign: "center" }}>
                Exploring a variation — not the actual game
              </div>
            )}
            <ChessBoard
              position={currentFen}
              onMove={handleMove}
              getLegalMoves={getLegalMoves}
              lastMove={lastMove}
              checkSquare={checkSquare}
              checkmate={checkmate}
              slowMotion={slowMotion}
              arrows={arrows}
              boardOrientation={orientation}
              allowDragging={!pending}
              interactive={!pending}
              id="analysis-board"
              moveQualityBadge={moveQualityBadge}
            />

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

            <div className="center" style={{ marginTop: 6, fontFamily: "monospace", fontSize: 18 }}>
              {currentScore != null ? formatEval(currentScore) : "…"}
            </div>
            <div className="control-grid" style={{ marginTop: 8, justifyContent: "center" }}>
              <button onClick={() => go(0)} disabled={backDisabled}>⏮</button>
              <button onClick={stepBack} disabled={backDisabled}>◀</button>
              <button onClick={stepForward} disabled={forwardDisabled}>▶</button>
              <button onClick={() => go(last)} disabled={!inVariation && mainIndex === last}>⏭</button>
              <button onClick={() => setFlip((f) => !f)}>Flip</button>
              {inVariation && (
                <button className="btn-primary" onClick={resetToAnchor}>
                  Reset
                </button>
              )}
            </div>
            <p className="center muted" style={{ fontSize: 12 }}>
              {inVariation
                ? `Variation move ${variationIndex}/${variation.length} · branched at ply ${mainIndex}`
                : `Move ${mainIndex} / ${last} · ← / → keys`}
            </p>
          </div>
        </div>

        <div className="side-panel">
          <div className="panel-card">
            <MoveHistory
              history={sans}
              activeIndex={mainIndex}
              onMoveClick={go}
              annotations={annotations}
              variation={
                inVariation
                  ? { anchorPly: mainIndex, moves: variation, activeVarIndex: variationIndex, onVarMoveClick: jumpToVariation }
                  : null
              }
            />
          </div>
          <div className="panel-card">
            <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Move quality</div>
            <div className="control-grid" style={{ marginBottom: 10 }}>
              <button className="btn-sm full icon-label" onClick={toggleBestMoveArrow}>
                {showBestMoveArrow ? <Eye size={14} /> : <EyeOff size={14} />}
                Best-move arrow: {showBestMoveArrow ? "on" : "off"}
              </button>
              <button className="btn-sm full icon-label" onClick={toggleMoveQualityBadges}>
                {showMoveQualityBadges ? <Eye size={14} /> : <EyeOff size={14} />}
                Board badges: {showMoveQualityBadges ? "on" : "off"}
              </button>
            </div>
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
