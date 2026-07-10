import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Chess } from "chess.js";
import {
  Zap,
  Eye,
  X,
  Handshake,
  RotateCcw,
  Flag,
  SkipBack,
  ChevronLeft,
  ChevronRight,
  SkipForward,
  FlipVertical2,
} from "lucide-react";

import { getSocket } from "../socket.js";
import { useSettings } from "../context/SettingsContext.jsx";
import ChessBoard from "../components/ChessBoard.jsx";
import GameEndModal from "../components/GameEndModal.jsx";
import MoveHistory from "../components/MoveHistory.jsx";
import { formatClock } from "../components/PlayerBar.jsx";
import CapturedTray from "../components/CapturedTray.jsx";
import BoardControls from "../components/BoardControls.jsx";
import Chat from "../components/Chat.jsx";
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

// Speed category shown next to the time control, matching the presets in OnlineLobby.
const TC_CATEGORY = {
  "1+0": "Bullet",
  "2+1": "Bullet",
  "3+0": "Blitz",
  "3+2": "Blitz",
  "5+0": "Blitz",
  "10+0": "Rapid",
  "15+10": "Rapid",
  "30+0": "Classical",
};

/** Piece letter at a square from a FEN, or null. */
function pieceAt(fen, square) {
  const file = square.charCodeAt(0) - 97;
  const rank = 8 - parseInt(square[1], 10);
  const rows = fen.split(" ")[0].split("/");
  let f = 0;
  for (const ch of rows[rank]) {
    if (/\d/.test(ch)) f += parseInt(ch, 10);
    else {
      if (f === file) return ch;
      f++;
    }
  }
  return null;
}
const colorAt = (fen, sq) => {
  const p = pieceAt(fen, sq);
  return p ? (p === p.toUpperCase() ? "w" : "b") : null;
};

/** Pseudo-legal targets for a piece when it's NOT your turn (for premove hints). */
function pseudoTargets(fen, square, myColor) {
  const parts = fen.split(" ");
  parts[1] = myColor;
  parts[3] = "-"; // clear en-passant to keep the swapped position valid
  try {
    return new Chess(parts.join(" ")).moves({ square, verbose: true });
  } catch {
    return [];
  }
}

export default function OnlineGame() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { playSound, slowMotion } = useSettings();
  const [state, setState] = useState(null);
  const [myColor, setMyColor] = useState(null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [pending, setPending] = useState(null);
  const [premove, setPremoveState] = useState(null);
  const [flip, setFlip] = useState(false);
  const [viewPly, setViewPly] = useState(null); // null = following live position
  const [, forceTick] = useState(0);
  const [modalDismissed, setModalDismissed] = useState(false);
  const [findingNewGame, setFindingNewGame] = useState(false);
  const [findElapsed, setFindElapsed] = useState(0);

  const chessRef = useRef(new Chess());
  const receivedAtRef = useRef(Date.now());
  const stateRef = useRef(null);
  const myColorRef = useRef(null);
  const premoveRef = useRef(null);
  const prevHistRef = useRef(null);
  const prevOverRef = useRef(false);
  const findingNewGameRef = useRef(false);

  const setPremove = (pm) => {
    premoveRef.current = pm;
    setPremoveState(pm);
  };

  const applyState = useCallback((s) => {
    stateRef.current = s;
    receivedAtRef.current = Date.now();
    try {
      chessRef.current.load(s.fen);
    } catch {
      /* ignore */
    }
    setState(s);
  }, []);

  // A fresh game (new code, e.g. after a rematch or a "New game" requeue)
  // should show its own modal and not still be "finding".
  useEffect(() => {
    setModalDismissed(false);
    setFindingNewGame(false);
  }, [code]);

  useEffect(() => {
    const socket = getSocket();
    const doResync = () => {
      socket.emit("game:resync", { code }, (res) => {
        if (res?.error) return setError(res.error);
        setMyColor(res.color);
        myColorRef.current = res.color;
        if (res.state) applyState(res.state);
      });
    };
    const onUpdate = (s) => {
      if (s.code === code) applyState(s);
    };
    const onRematch = ({ code: newCode }) => navigate(`/play/online/${newCode}`);
    socket.on("game:update", onUpdate);
    socket.on("game:rematch-start", onRematch);
    socket.on("connect", doResync);
    doResync();
    return () => {
      socket.off("game:update", onUpdate);
      socket.off("game:rematch-start", onRematch);
      socket.off("connect", doResync);
      socket.emit("game:leave", { code });
      // Leaving this game page while still searching for a new one — don't
      // leave an orphaned entry sitting in the matchmaking queue.
      if (findingNewGameRef.current) socket.emit("matchmaking:cancel");
    };
  }, [code, applyState, navigate]);

  // "New game" (from the result modal or the side panel) searches for a
  // fresh opponent at the same time control WITHOUT leaving this page — the
  // board stays put showing a "finding opponent" state, then we navigate
  // straight to the new game once matched, same as the deferred-join
  // pattern used on the lobby page (see OnlineLobby.jsx history for why a
  // setTimeout matters under React StrictMode).
  useEffect(() => {
    if (!findingNewGame) return;
    const socket = getSocket();
    const onFound = (m) => {
      setFindingNewGame(false);
      navigate(`/play/online/${m.code}`);
    };
    const onCancelled = () => setFindingNewGame(false);
    socket.on("match:found", onFound);
    socket.on("matchmaking:cancelled", onCancelled);
    return () => {
      socket.off("match:found", onFound);
      socket.off("matchmaking:cancelled", onCancelled);
    };
  }, [findingNewGame, navigate]);

  useEffect(() => {
    findingNewGameRef.current = findingNewGame;
  }, [findingNewGame]);

  // Elapsed-time ticker while finding a new game.
  useEffect(() => {
    if (!findingNewGame) return;
    setFindElapsed(0);
    const started = Date.now();
    const id = setInterval(() => setFindElapsed(Math.floor((Date.now() - started) / 1000)), 500);
    return () => clearInterval(id);
  }, [findingNewGame]);

  function findNewGame() {
    setFindingNewGame(true);
    setTimeout(() => getSocket().emit("matchmaking:join", { timeControl: state.timeControl }), 0);
  }
  function cancelFindNewGame() {
    getSocket().emit("matchmaking:cancel");
    setFindingNewGame(false);
  }

  // Sounds from the server's move result; also run queued premoves.
  useEffect(() => {
    if (!state) return;
    const hist = state.history.length;
    if (prevHistRef.current === null) {
      prevHistRef.current = hist;
      prevOverRef.current = state.over;
    } else if (hist > prevHistRef.current) {
      playSound(resolveMoveSound({ flags: state.lastMove?.flags || "", isCheck: state.check, isGameOver: state.over }));
    } else if (state.over && !prevOverRef.current) {
      playSound("game-end");
    }
    prevHistRef.current = hist;
    prevOverRef.current = state.over;

    // Execute or discard a queued premove now that it may be our turn.
    const pm = premoveRef.current;
    if (pm && myColorRef.current && !state.over && state.turn === myColorRef.current) {
      setPremove(null);
      const cand = chessRef.current
        .moves({ square: pm.from, verbose: true })
        .find((m) => m.to === pm.to);
      if (cand) emitMove(pm.from, pm.to, cand.promotion ? "q" : undefined);
      // else: silently discarded (no longer legal)
    }
  }, [state, playSound]);

  useEffect(() => {
    const id = setInterval(() => forceTick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, []);

  // Stop following live moves once the player rewinds; reset on entering a new game.
  useEffect(() => setViewPly(null), [code]);

  // Low-time warnings: soft tick once when YOUR clock first drops below each
  // threshold — an early heads-up at 1 minute, then a more urgent one at 10s.
  const warn60Ref = useRef(false);
  const warn10Ref = useRef(false);
  useEffect(() => {
    const id = setInterval(() => {
      const s = stateRef.current;
      if (!s || !s.timed || !s.clockRunning || !myColor || s.turn !== myColor) return;
      const base = myColor === "w" ? s.clocks.white : s.clocks.black;
      const live = base - (Date.now() - receivedAtRef.current);

      if (live <= 60000 && live > 0 && !warn60Ref.current) {
        warn60Ref.current = true;
        playSound("lowtime");
      } else if (live > 60500) {
        warn60Ref.current = false;
      }

      if (live <= 10000 && live > 0 && !warn10Ref.current) {
        warn10Ref.current = true;
        playSound("lowtime");
      } else if (live > 10500) {
        warn10Ref.current = false;
      }
    }, 250);
    return () => clearInterval(id);
  }, [myColor, playSound]);

  const getLegalMoves = useCallback(
    (square) => {
      const s = stateRef.current;
      if (!s || s.over || !s.started || !myColor) return [];
      const chess = chessRef.current;
      if (chess.turn() === myColor) return chess.moves({ square, verbose: true });
      // Opponent's turn: show pseudo-legal targets for our own pieces (premove).
      if (colorAt(s.fen, square) === myColor) return pseudoTargets(s.fen, square, myColor);
      return [];
    },
    [myColor]
  );

  function emitMove(from, to, promotion) {
    getSocket().emit("game:move", { code, from, to, promotion }, (res) => {
      if (res?.error) {
        setToast(res.error);
        setTimeout(() => setToast(null), 2000);
      }
    });
  }

  function handleMove(from, to) {
    const s = stateRef.current;
    if (!s || s.over || !s.started || !myColor) return false;
    const chess = chessRef.current;

    if (chess.turn() === myColor) {
      const cand = chess.moves({ square: from, verbose: true }).find((m) => m.to === to);
      if (!cand) return false;
      if (cand.promotion) {
        setPending({ from, to });
        return false;
      }
      emitMove(from, to);
      return false;
    }

    // Opponent's turn → queue a premove (only our own pieces). Auto-queen promos.
    if (colorAt(s.fen, from) === myColor) setPremove({ from, to });
    return false;
  }

  function choosePromotion(piece) {
    if (pending) {
      emitMove(pending.from, pending.to, piece);
      setPending(null);
    }
  }

  const material = useMemo(
    () => computeMaterial(state ? state.fen : new Chess().fen()),
    [state]
  );

  const totalPlies = state ? state.history.length : 0;
  const isLive = viewPly === null || viewPly >= totalPlies;

  // Board position while rewinding through history (doesn't touch the live game).
  const displayFen = useMemo(() => {
    if (!state) return new Chess().fen();
    if (viewPly === null || viewPly >= state.history.length) return state.fen;
    const c = new Chess();
    for (let i = 0; i < viewPly; i++) {
      try {
        c.move(state.history[i]);
      } catch {
        break;
      }
    }
    return c.fen();
  }, [state, viewPly]);

  const checkSquare = useMemo(() => findCheckSquareFromFen(displayFen), [displayFen]);
  const checkmate = isLive && state?.over && state?.result?.reason === "checkmate";

  function stepStart() {
    setViewPly(0);
  }
  function stepBack() {
    setViewPly((v) => Math.max(0, (v === null ? totalPlies : v) - 1));
  }
  function stepForward() {
    setViewPly((v) => {
      const next = (v === null ? totalPlies : v) + 1;
      return next >= totalPlies ? null : next;
    });
  }
  function stepEnd() {
    setViewPly(null);
  }

  // ←/→ rewind through move history, same as the toolbar buttons. Ignored while
  // typing in chat (or any input) so arrow keys still move the text cursor there.
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepBack();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepForward();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [totalPlies]);

  if (error) {
    return (
      <div className="page-narrow">
        <p className="error-text">{error}</p>
        <BackLink to="/play/online">Back to lobby</BackLink>
      </div>
    );
  }
  if (!state) return <p className="center" style={{ padding: 40 }}>Connecting to game…</p>;

  const baseOrient = myColor === "b" ? "black" : "white";
  const orientation = flip ? (baseOrient === "white" ? "black" : "white") : baseOrient;

  const elapsed = state.clockRunning ? Date.now() - receivedAtRef.current : 0;
  const liveWhite = state.clockRunning && state.turn === "w" ? state.clocks.white - elapsed : state.clocks.white;
  const liveBlack = state.clockRunning && state.turn === "b" ? state.clocks.black - elapsed : state.clocks.black;
  const msFor = (c) => (c === "w" ? liveWhite : liveBlack);

  const canPlay = Boolean(myColor) && state.started && !state.over;
  const topColor = orientation === "white" ? "b" : "w";
  const bottomColor = orientation === "white" ? "w" : "b";

  const row = (color, extraClass = "") => {
    const p = color === "w" ? state.players.white : state.players.black;
    const clockMs = state.timed ? msFor(color) : null;
    const active = state.turn === color && state.clockRunning && state.started && !state.over;
    const low = clockMs !== null && clockMs <= 10000;
    const captured = color === "w" ? material.capturedByWhite : material.capturedByBlack;
    const advantage = color === "w" ? Math.max(0, material.diff) : Math.max(0, -material.diff);
    const initial = (p?.username || "?").charAt(0).toUpperCase();
    const delta = p && state.ratingResult ? state.ratingResult[p.userId]?.delta : null;
    return (
      <div className={`gp-row${extraClass ? ` ${extraClass}` : ""}`}>
        <div className="gp-player">
          <span className="gp-avatar-box">{initial}</span>
          <span className={`dot ${(p?.connected ?? true) ? "online" : "offline"}`} />
          <span className="player-name">
            {p?.username || "…waiting"}
            {myColor === color && <span className="you"> (you)</span>}
            {delta != null && (
              <span className={delta >= 0 ? "rating-up" : "rating-down"} style={{ marginLeft: 6, fontSize: 12 }}>
                {delta >= 0 ? `+${delta}` : delta}
              </span>
            )}
          </span>
          <CapturedTray ownerColor={color} captured={captured} advantage={advantage} />
        </div>
        {clockMs !== null && (
          <div className={`gp-clock${active ? " active" : ""}${low ? " low" : ""}`}>
            {formatClock(clockMs)}
          </div>
        )}
      </div>
    );
  };

  const drawFromOpponent = state.drawOfferBy && state.drawOfferBy !== myColor;
  const drawPending = state.drawOfferBy && state.drawOfferBy === myColor;
  const takebackFromOpponent = state.takebackOfferBy && state.takebackOfferBy !== myColor;
  const takebackPending = state.takebackOfferBy && state.takebackOfferBy === myColor;
  const rematchOffered = state.rematchOfferBy && state.rematchOfferBy !== myColor;
  const rematchPending = state.rematchOfferBy && state.rematchOfferBy === myColor;
  const canAbort = state.started && !state.over && state.plies === 0 && Boolean(myColor);
  const emit = (ev) => getSocket().emit(ev, { code });

  const modeWord = state.isRated ? "Rated" : "Casual";
  const modeLabel = state.timeControl === "unlimited"
    ? `Unlimited • ${modeWord}`
    : `${state.timeControl} • ${modeWord} • ${TC_CATEGORY[state.timeControl] || "Casual"}`;

  return (
    <div className="page page-wide">
      <div className="spread">
        <h1 style={{ margin: 0 }}>Online Game</h1>
        <BackLink to="/dashboard">Dashboard</BackLink>
      </div>

      {!state.started && (
        <div className="status-banner">
          Waiting for an opponent. Share this code:{" "}
          <strong style={{ fontFamily: "monospace", fontSize: 20 }}>{code}</strong>
        </div>
      )}
      {toast && <div className="error-text" style={{ margin: "8px 0" }}>{toast}</div>}

      {drawFromOpponent && !state.over && (
        <div className="status-banner">
          Opponent offers a draw.{" "}
          <button className="btn-sm btn-primary" onClick={() => emit("game:draw-accept")}>Accept</button>{" "}
          <button className="btn-sm" onClick={() => emit("game:draw-decline")}>Decline</button>
        </div>
      )}
      {takebackFromOpponent && !state.over && (
        <div className="status-banner">
          Opponent requests a takeback.{" "}
          <button className="btn-sm btn-primary" onClick={() => emit("game:takeback-accept")}>Accept</button>{" "}
          <button className="btn-sm" onClick={() => emit("game:takeback-decline")}>Decline</button>
        </div>
      )}
      {rematchOffered && (
        <div className="status-banner over">
          Opponent wants a rematch.{" "}
          <button className="btn-sm btn-primary" onClick={() => emit("game:rematch-offer")}>Accept</button>
        </div>
      )}

      <div className="game-layout">
        <div className="left-panel">
          <div className="panel-card game-info-card">
            <div className="gi-mode">
              <span className="gi-icon"><Zap size={18} /></span>
              <div>
                <div>{modeLabel}</div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {!myColor ? "Spectating" : "Right now"}
                  {state.spectatorCount > 0 && (
                    <span className="spectator-count">
                      {" "}· <Eye size={13} /> {state.spectatorCount} watching
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="gi-players">
              <div className="gi-player">
                <span className="gi-avatar white" />
                {state.players.white?.username || "…waiting"}
              </div>
              <div className="gi-player">
                <span className="gi-avatar black" />
                {state.players.black?.username || "…waiting"}
              </div>
            </div>
          </div>
          <Chat code={code} />
        </div>

        <div className="board-col" style={{ position: "relative" }}>
          {row(topColor, "gp-row-mobile-bar")}
          <ChessBoard
            position={displayFen}
            onMove={handleMove}
            getLegalMoves={getLegalMoves}
            lastMove={
              isLive && state.lastMove
                ? { from: state.lastMove.from, to: state.lastMove.to, captured: /[ce]/.test(state.lastMove.flags || "") }
                : null
            }
            premove={premove}
            checkSquare={checkSquare}
            checkmate={checkmate}
            slowMotion={slowMotion}
            boardOrientation={orientation}
            allowDragging={canPlay && isLive}
            interactive={canPlay && isLive}
            id="online-board"
            maxWidth={560}
          />
          {row(bottomColor, "gp-row-mobile-bar")}

          {premove && (
            <div className="center" style={{ marginTop: 6 }}>
              <span className="muted" style={{ fontSize: 13 }}>
                Premove: {premove.from}→{premove.to}{" "}
                <button className="btn-sm" onClick={() => setPremove(null)}>
                  <X size={13} />
                </button>
              </span>
            </div>
          )}

          {pending && (
            <div className="promo-overlay">
              <div className="card center">
                <p style={{ marginTop: 0 }}>Promote to:</p>
                <div className="control-grid">
                  {PROMOTION_PIECES.map((p) => (
                    <button key={p.code} onClick={() => choosePromotion(p.code)}>{p.label}</button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {findingNewGame ? (
            <div className="game-end-overlay">
              <div className="game-end-modal center">
                <div className="spinner" />
                <p style={{ fontWeight: 600, marginBottom: 4 }}>Finding a new opponent…</p>
                <p className="muted" style={{ marginTop: 0 }}>
                  {state.timeControl === "unlimited" ? "No clock" : state.timeControl} · {findElapsed}s
                </p>
                <button onClick={cancelFindNewGame}>Cancel</button>
              </div>
            </div>
          ) : (
            state.over &&
            !modalDismissed && (
              <GameEndModal
                perspective={myColor}
                result={state.result}
                aborted={state.aborted}
                players={{
                  white: state.players.white && {
                    name: state.players.white.username,
                    ratingDelta: state.ratingResult?.[state.players.white.userId]?.delta ?? null,
                  },
                  black: state.players.black && {
                    name: state.players.black.username,
                    ratingDelta: state.ratingResult?.[state.players.black.userId]?.delta ?? null,
                  },
                }}
                onRematch={myColor ? () => emit("game:rematch-offer") : undefined}
                rematchLabel={rematchPending ? "Rematch offered…" : "Rematch"}
                rematchDisabled={rematchPending}
                onNewGame={findNewGame}
                onAnalysis={state.gameId ? () => navigate(`/analysis/${state.gameId}`) : undefined}
                onClose={() => setModalDismissed(true)}
              />
            )
          )}
        </div>

        <div className="side-panel">
          <div className="game-panel">
            {row(topColor, "gp-row-desktop-only")}

            <div className="gp-toolbar">
              <button title="Go to start" onClick={stepStart} disabled={viewPly === 0 || totalPlies === 0}>
                <SkipBack size={16} />
              </button>
              <button title="Step back (←)" onClick={stepBack} disabled={viewPly === 0 || totalPlies === 0}>
                <ChevronLeft size={16} />
              </button>
              <button title="Step forward (→)" onClick={stepForward} disabled={isLive}>
                <ChevronRight size={16} />
              </button>
              <button title="Go to live" onClick={stepEnd} disabled={isLive}>
                <SkipForward size={16} />
              </button>
              <button title="Flip board" onClick={() => setFlip((f) => !f)}>
                <FlipVertical2 size={16} />
              </button>
            </div>

            <div className="gp-body">
              {totalPlies === 0 ? (
                <div className="gp-status">
                  <div className="muted">You play the {myColor === "b" ? "black" : "white"} pieces.</div>
                  <strong>
                    {!state.started
                      ? "Waiting for opponent…"
                      : state.turn === myColor
                      ? "It's your turn!"
                      : "Waiting for opponent to move…"}
                  </strong>
                </div>
              ) : (
                <>
                  <OpeningLabel history={state.history} />
                  <MoveHistory
                    history={state.history}
                    activeIndex={isLive ? totalPlies : viewPly}
                    onMoveClick={(ply) => setViewPly(ply >= totalPlies ? null : ply)}
                  />
                </>
              )}
            </div>

            {!myColor ? (
              <div className="gp-actions center muted">Spectating — moves are disabled.</div>
            ) : state.over ? (
              <div className="gp-actions">
                <button className="btn-primary" onClick={() => emit("game:rematch-offer")} disabled={rematchPending}>
                  {rematchPending ? "Rematch offered…" : "Rematch"}
                </button>
                <button className="center" onClick={findNewGame} disabled={findingNewGame}>
                  New game
                </button>
              </div>
            ) : (
              <div className="gp-actions">
                <button title="Abort" onClick={() => emit("game:abort")} disabled={!canAbort}>
                  <X size={16} />
                </button>
                <button
                  title={drawPending ? "Draw offered…" : "Offer draw"}
                  onClick={() => emit("game:draw-offer")}
                  disabled={!canPlay || drawPending}
                >
                  <Handshake size={16} />
                </button>
                <button
                  title={takebackPending ? "Takeback sent…" : "Request takeback"}
                  onClick={() => emit("game:takeback-offer")}
                  disabled={!canPlay || takebackPending || state.plies === 0}
                >
                  <RotateCcw size={16} />
                </button>
                <button
                  title="Resign"
                  className="danger"
                  onClick={() => window.confirm("Resign this game?") && emit("game:resign")}
                  disabled={!canPlay}
                >
                  <Flag size={16} />
                </button>
              </div>
            )}

            {row(bottomColor, "gp-row-desktop-only")}
          </div>

          <div className="panel-card">
            <BoardControls />
          </div>
        </div>
      </div>
    </div>
  );
}
