import { Chess } from "chess.js";

import { saveGame } from "../models/game.model.js";
import { applyRatingResults } from "../models/rating.model.js";

/**
 * In-memory store of active games, keyed by room code.
 *
 * SERVER-AUTHORITATIVE MODEL: the server owns the chess.js instance and the
 * clocks. Clients only send *intended* moves; the server validates each one and
 * broadcasts the resulting state. A hacked client cannot make an illegal move
 * or fake its clock — this is the core anti-cheat property of online chess.
 */
const games = new Map();

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no ambiguous 0/O/1/I/L
const room = (code) => `game:${code}`;
const other = (color) => (color === "w" ? "b" : "w");
const safeAck = (ack, payload) => {
  if (typeof ack === "function") ack(payload);
};

// Coalesce bursts of games starting/ending into a single lobby refresh signal,
// so the Watch Games page doesn't re-fetch (and re-query ratings) once per event.
let lobbyDirtyTimer = null;
function markLobbyDirty(io) {
  if (lobbyDirtyTimer) return;
  lobbyDirtyTimer = setTimeout(() => {
    lobbyDirtyTimer = null;
    io.emit("lobby:dirty");
  }, 250);
}

function parseTimeControl(tc) {
  if (!tc || tc === "unlimited" || tc === "none") {
    return { timed: false, base: 0, increment: 0, label: "unlimited" };
  }
  const m = /^(\d+)\+(\d+)$/.exec(String(tc).trim());
  if (!m) return { timed: false, base: 0, increment: 0, label: "unlimited" };
  return {
    timed: true,
    base: parseInt(m[1], 10) * 60 * 1000,
    increment: parseInt(m[2], 10) * 1000,
    label: `${m[1]}+${m[2]}`,
  };
}

function generateCode() {
  let code;
  do {
    code = Array.from(
      { length: 5 },
      () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
    ).join("");
  } while (games.has(code));
  return code;
}

function playerColor(game, userId) {
  if (game.white && game.white.userId === userId) return "w";
  if (game.black && game.black.userId === userId) return "b";
  return null;
}

// --- Clock helpers -----------------------------------------------------------

/** Subtract elapsed time from the side currently on move. */
function chargeElapsed(game) {
  if (!game.timed || !game.turnStartedAt) return;
  const turn = game.chess.turn();
  const elapsed = Date.now() - game.turnStartedAt;
  game.clock[turn] = Math.max(0, game.clock[turn] - elapsed);
}

function clearTimer(game) {
  if (game.timer) {
    clearTimeout(game.timer);
    game.timer = null;
  }
}

/** Arm a timer that flags the side on move when their clock hits zero. */
function scheduleTimeout(io, game) {
  clearTimer(game);
  if (!game.timed || game.over || !game.started) return;
  const turn = game.chess.turn();
  const remaining = game.clock[turn] - (Date.now() - game.turnStartedAt);
  game.timer = setTimeout(() => {
    game.clock[turn] = 0;
    endGame(io, game, { winner: other(turn), reason: "timeout" });
  }, Math.max(0, remaining));
}

// --- State broadcasting ------------------------------------------------------

/** Spectators currently in the room = room members that aren't a seated player's socket. */
function countSpectators(io, game) {
  const roomSet = io.sockets.adapter.rooms.get(room(game.code)) || new Set();
  const occupied = [game.white?.socketId, game.black?.socketId].filter(
    (id) => id && roomSet.has(id)
  ).length;
  return Math.max(0, roomSet.size - occupied);
}

function buildState(game, io) {
  const turn = game.chess.turn();
  let w = game.clock.w;
  let b = game.clock.b;
  if (game.timed && game.started && !game.over && game.turnStartedAt) {
    const elapsed = Date.now() - game.turnStartedAt;
    if (turn === "w") w = Math.max(0, w - elapsed);
    else b = Math.max(0, b - elapsed);
  }
  return {
    code: game.code,
    gameId: game.gameId || null, // DB row id once persisted — powers the post-game "Analysis" link
    timeControl: game.timeControl,
    timed: game.timed,
    isRated: !!game.isRated,
    ratingResult: game.ratingResult || null,
    fen: game.chess.fen(),
    turn,
    check: game.chess.isCheck(),
    history: game.chess.history(),
    started: game.started,
    over: game.over,
    result: game.result, // { winner, reason, resultStr } | null
    aborted: !!game.aborted,
    lastMove: game.lastMove, // { san, flags, from, to, color } | null — drives sounds
    plies: game.chess.history().length,
    drawOfferBy: game.drawOfferBy || null,
    takebackOfferBy: game.takebackOfferBy || null,
    rematchOfferBy: game.rematchOfferBy || null,
    clocks: { white: Math.round(w), black: Math.round(b) },
    clockRunning: game.timed && game.started && !game.over,
    serverNow: Date.now(),
    spectatorCount: countSpectators(io, game),
    players: {
      white: game.white
        ? { userId: game.white.userId, username: game.white.username, connected: game.white.connected }
        : null,
      black: game.black
        ? { userId: game.black.userId, username: game.black.username, connected: game.black.connected }
        : null,
    },
  };
}

function emitState(io, game) {
  io.to(room(game.code)).emit("game:update", buildState(game, io));
}

// --- Game lifecycle ----------------------------------------------------------

function startGame(io, game) {
  game.started = true;
  game.startedAt = new Date();
  game.turnStartedAt = Date.now();
  scheduleTimeout(io, game);
}

function endGame(io, game, { winner, reason }) {
  if (game.over) return;
  // Charge the final think time before freezing the clock (unless already flagged).
  if (reason !== "timeout") chargeElapsed(game);
  game.over = true;
  game.drawOfferBy = null;
  game.takebackOfferBy = null;
  clearTimer(game);
  game.turnStartedAt = null;
  game.endedAt = new Date();
  const resultStr =
    winner === "w" ? "1-0" : winner === "b" ? "0-1" : "1/2-1/2";
  game.result = { winner: winner || null, reason, resultStr };
  emitState(io, game);
  markLobbyDirty(io);
  persist(io, game);
}

async function persist(io, game) {
  if (game.saved) return;
  game.saved = true;
  try {
    game.gameId = await saveGame({
      whiteId: game.white?.userId ?? null,
      blackId: game.black?.userId ?? null,
      pgn: game.chess.pgn(),
      result: game.result.resultStr,
      timeControl: game.timeControl,
      startedAt: game.startedAt,
      endedAt: game.endedAt,
      isRated: game.isRated,
      isPrivate: game.isPrivate,
    });
  } catch (err) {
    console.error("[game] Failed to save finished game:", err.message);
  }

  if (game.isRated && game.white && game.black) {
    try {
      const scoreFor = (color) =>
        game.result.winner === color ? 1 : game.result.winner ? 0 : 0.5;
      const result = await applyRatingResults(
        game.gameId,
        { userId: game.white.userId, score: scoreFor("w") },
        { userId: game.black.userId, score: scoreFor("b") }
      );
      game.ratingResult = {
        [game.white.userId]: result[game.white.userId],
        [game.black.userId]: result[game.black.userId],
      };
    } catch (err) {
      console.error("[game] Failed to apply rating change:", err.message);
    }
  }

  // Single follow-up broadcast carrying whatever became available above —
  // the DB gameId (for the post-game "Analysis" link) and, for rated games,
  // the rating deltas.
  emitState(io, game);
}

// --- Socket handlers ---------------------------------------------------------

/** Build a fresh game object with empty seats. */
function newGameObject(code, tc) {
  return {
    code,
    timeControl: tc.label,
    timed: tc.timed,
    increment: tc.increment,
    base: tc.base,
    chess: new Chess(),
    white: null,
    black: null,
    clock: { w: tc.base, b: tc.base },
    turnStartedAt: null,
    started: false,
    over: false,
    saved: false,
    aborted: false,
    isRated: false,
    isPrivate: false,
    ratingResult: null,
    result: null,
    lastMove: null,
    drawOfferBy: null,
    takebackOfferBy: null,
    rematchOfferBy: null,
    rematchCode: null,
    snapshots: [], // per-ply clock snapshots (for takebacks)
    chat: [], // in-memory chat messages for the session
    startedAt: null,
    endedAt: null,
    timer: null,
  };
}

/**
 * Create a started game directly between two players (used by direct
 * challenges). The challenger plays White. Both players attach via resync.
 */
export function createChallengeGame(io, white, black, timeControl, { rated = false } = {}) {
  const tc = parseTimeControl(timeControl);
  const code = generateCode();
  const game = newGameObject(code, tc);
  game.isRated = rated;
  game.white = { userId: white.id, username: white.username, socketId: null, connected: false };
  game.black = { userId: black.id, username: black.username, socketId: null, connected: false };
  games.set(code, game);
  startGame(io, game);
  markLobbyDirty(io);
  return code;
}

/** In-game chat: only broadcast to sockets in this game's room. */
export function chat(io, socket, payload) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game) return;
  const roomSet = io.sockets.adapter.rooms.get(room(game.code));
  if (!roomSet || !roomSet.has(socket.id)) return; // sender must be in the room
  const text = String(payload.text || "").slice(0, 500).trim();
  if (!text) return;
  const msg = { username: socket.user.username, userId: socket.user.id, text, ts: Date.now() };
  game.chat.push(msg);
  if (game.chat.length > 100) game.chat.shift();
  io.to(room(game.code)).emit("game:chat", msg);
}

const seat = (socket) => ({
  userId: socket.user.id,
  username: socket.user.username,
  socketId: socket.id,
  connected: true,
});

export function createGame(io, socket, payload, ack) {
  const tc = parseTimeControl(payload?.timeControl);
  const code = generateCode();
  const game = newGameObject(code, tc);
  game.isPrivate = true; // room-code "play a friend" game — never rated, never public
  game.white = seat(socket);
  games.set(code, game);
  socket.join(room(code));
  safeAck(ack, { ok: true, code, color: "w" });
  emitState(io, game); // creator sees a "waiting for opponent" board
}

export function joinGame(io, socket, payload, ack) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game) return safeAck(ack, { error: "Game not found." });
  if (game.over) return safeAck(ack, { error: "Game already finished." });

  // Already a player? Treat as a reconnect.
  const existing = playerColor(game, socket.user.id);
  if (existing) {
    attachPlayer(io, socket, game, existing);
    return safeAck(ack, { ok: true, code: game.code, color: existing });
  }

  if (game.black) return safeAck(ack, { error: "Game is full." });

  game.black = seat(socket);
  socket.join(room(game.code));
  startGame(io, game);
  safeAck(ack, { ok: true, code: game.code, color: "b" });
  emitState(io, game);
}

/** Re-attach a returning player's socket (page refresh / reconnect). */
function attachPlayer(io, socket, game, color) {
  const seat = color === "w" ? game.white : game.black;
  seat.socketId = socket.id;
  seat.connected = true;
  socket.join(room(game.code));
  emitState(io, game);
}

export function resync(io, socket, payload, ack) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game) return safeAck(ack, { error: "Game not found." });
  const color = playerColor(game, socket.user.id);
  if (color) {
    attachPlayer(io, socket, game, color);
  } else {
    // Not a player — allow a read-only spectator view.
    socket.join(room(game.code));
    emitState(io, game); // let existing viewers see the updated spectator count
  }
  socket.emit("game:chat-history", game.chat); // in-memory session chat
  safeAck(ack, { ok: true, code: game.code, color, state: buildState(game, io) });
}

/** A viewer (player or spectator) navigating away — leave the room so spectator
 * counts and future broadcasts stay accurate. Harmless for players: resync()
 * fully rejoins them on their next visit. */
export function leaveGame(io, socket, payload) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game) return;
  socket.leave(room(game.code));
  emitState(io, game);
}

/** Ongoing, publicly-listable games for the Watch Games lobby (excludes
 * room-code "play a friend" games, which are meant to stay link-only). */
export function getActiveGames() {
  const list = [];
  for (const game of games.values()) {
    if (!game.started || game.over || game.isPrivate) continue;
    list.push({
      code: game.code,
      white: game.white ? { userId: game.white.userId, username: game.white.username } : null,
      black: game.black ? { userId: game.black.userId, username: game.black.username } : null,
      timeControl: game.timeControl,
      timed: game.timed,
      isRated: !!game.isRated,
      plies: game.chess.history().length,
    });
  }
  return list;
}

export function move(io, socket, payload, ack) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game) return safeAck(ack, { error: "Game not found." });
  if (!game.started || game.over)
    return safeAck(ack, { error: "Game is not active." });

  const color = playerColor(game, socket.user.id);
  if (!color) return safeAck(ack, { error: "You are not a player." });

  const turn = game.chess.turn();
  if (color !== turn) return safeAck(ack, { error: "Not your turn." });

  // Snapshot clock state BEFORE this move so a takeback can restore it.
  game.snapshots.push({
    clock: { w: game.clock.w, b: game.clock.b },
    lastMove: game.lastMove,
  });

  // Charge think time first; if it drops the mover to zero, that's a timeout.
  chargeElapsed(game);
  if (game.timed && game.clock[turn] <= 0) {
    endGame(io, game, { winner: other(turn), reason: "timeout" });
    return safeAck(ack, { error: "Out of time." });
  }

  let applied;
  try {
    applied = game.chess.move({
      from: payload.from,
      to: payload.to,
      promotion: payload.promotion,
    });
  } catch {
    applied = null;
  }
  if (!applied) return safeAck(ack, { error: "Illegal move." });

  // Record last move (drives client sounds) and clear any pending draw offer.
  game.lastMove = {
    san: applied.san,
    flags: applied.flags,
    from: applied.from,
    to: applied.to,
    color: turn,
  };
  game.drawOfferBy = null;
  game.takebackOfferBy = null; // a new move cancels a pending takeback offer

  if (game.timed) game.clock[turn] += game.increment;
  game.turnStartedAt = Date.now();

  if (game.chess.isGameOver()) {
    let reason = "draw";
    let winner = null;
    if (game.chess.isCheckmate()) {
      reason = "checkmate";
      winner = turn; // the side that just moved delivered mate
    } else if (game.chess.isStalemate()) {
      reason = "stalemate";
    } else if (game.chess.isThreefoldRepetition()) {
      reason = "threefold repetition";
    } else if (game.chess.isInsufficientMaterial()) {
      reason = "insufficient material";
    } else if (game.chess.isDraw()) {
      // isDraw() with none of the above ⇒ the 50-move rule.
      reason = "fifty-move rule";
    }
    endGame(io, game, { winner, reason });
  } else {
    scheduleTimeout(io, game);
    emitState(io, game);
  }
  safeAck(ack, { ok: true });
}

export function resign(io, socket, payload) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game || game.over || !game.started) return;
  const color = playerColor(game, socket.user.id);
  if (!color) return;
  endGame(io, game, { winner: other(color), reason: "resignation" });
}

export function offerDraw(io, socket, payload) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game || game.over || !game.started) return;
  const color = playerColor(game, socket.user.id);
  if (!color) return;
  game.drawOfferBy = color;
  emitState(io, game);
}

export function acceptDraw(io, socket, payload) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game || game.over) return;
  const color = playerColor(game, socket.user.id);
  // Only the opponent of the offerer can accept.
  if (!color || !game.drawOfferBy || game.drawOfferBy === color) return;
  endGame(io, game, { winner: null, reason: "draw agreement" });
}

export function declineDraw(io, socket, payload) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game || game.over) return;
  const color = playerColor(game, socket.user.id);
  if (!color || !game.drawOfferBy || game.drawOfferBy === color) return;
  game.drawOfferBy = null;
  emitState(io, game);
}

// --- Takebacks ---------------------------------------------------------------

export function offerTakeback(io, socket, payload) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game || game.over || !game.started) return;
  const color = playerColor(game, socket.user.id);
  if (!color || game.chess.history().length === 0) return;
  game.takebackOfferBy = color;
  emitState(io, game);
}

export function acceptTakeback(io, socket, payload) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game || game.over || !game.started) return;
  const color = playerColor(game, socket.user.id);
  const offerer = game.takebackOfferBy;
  if (!color || !offerer || offerer === color) return; // only opponent accepts

  // Undo back to just before the offerer's most recent move: 1 ply if they just
  // moved (it's the opponent's turn), 2 plies if play has returned to them.
  const turn = game.chess.turn();
  let n = turn === offerer ? 2 : 1;
  n = Math.min(n, game.chess.history().length, game.snapshots.length);
  if (n <= 0) {
    game.takebackOfferBy = null;
    return emitState(io, game);
  }
  for (let i = 0; i < n; i++) game.chess.undo();
  const snap = game.snapshots[game.snapshots.length - n];
  game.snapshots.length -= n;
  if (snap) {
    game.clock = { ...snap.clock };
    game.lastMove = snap.lastMove;
  }
  game.takebackOfferBy = null;
  game.turnStartedAt = Date.now();
  scheduleTimeout(io, game);
  emitState(io, game);
}

export function declineTakeback(io, socket, payload) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game || game.over) return;
  const color = playerColor(game, socket.user.id);
  if (!color || !game.takebackOfferBy || game.takebackOfferBy === color) return;
  game.takebackOfferBy = null;
  emitState(io, game);
}

// --- Abort (only before the first move; no rating/history impact) ------------

export function abortGame(io, socket, payload) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game || game.over) return;
  const color = playerColor(game, socket.user.id);
  if (!color || game.chess.history().length > 0) return; // too late once a move is made
  game.over = true;
  game.aborted = true;
  clearTimer(game);
  game.turnStartedAt = null;
  game.result = { winner: null, reason: "aborted", resultStr: "*" };
  emitState(io, game); // note: NOT persisted — an abort doesn't count
  markLobbyDirty(io);
}

// --- Rematch (swap colors, same time control) --------------------------------

export function offerRematch(io, socket, payload) {
  const game = games.get(payload?.code?.toUpperCase?.());
  if (!game || !game.over) return; // only after a game finishes
  const color = playerColor(game, socket.user.id);
  if (!color) return;
  if (game.rematchOfferBy && game.rematchOfferBy === other(color)) {
    createRematch(io, game); // both agreed
  } else {
    game.rematchOfferBy = color;
    emitState(io, game);
  }
}

function createRematch(io, game) {
  if (game.rematchCode) return; // already created
  const tc = parseTimeControl(game.timeControl);
  const code = generateCode();
  const next = newGameObject(code, tc);
  next.isRated = game.isRated;
  next.isPrivate = game.isPrivate;
  // Swap colors: previous black is now white.
  next.white = { ...game.black };
  next.black = { ...game.white };
  games.set(code, next);
  startGame(io, next);
  if (!next.isPrivate) markLobbyDirty(io);
  game.rematchCode = code;
  io.to(room(game.code)).emit("game:rematch-start", { code });
}

export function handleDisconnect(io, socket) {
  for (const game of games.values()) {
    let changed = false;
    if (game.white && game.white.socketId === socket.id) {
      game.white.connected = false;
      changed = true;
    }
    if (game.black && game.black.socketId === socket.id) {
      game.black.connected = false;
      changed = true;
    }
    // Note: we deliberately do NOT end the game on disconnect — a refresh or
    // brief drop should let the player reconnect. The clock keeps running.
    if (changed) emitState(io, game);
  }
}
