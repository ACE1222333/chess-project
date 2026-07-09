import { Server } from "socket.io";

import { socketAuth } from "./auth.js";
import * as gm from "./gameManager.js";
import * as social from "./social.js";
import * as matchmaking from "./matchmaking.js";
import * as presence from "./presence.js";
import * as lobby from "./lobby.js";
import { setIO, emitToUser, userRoom } from "./ioRef.js";
import { getAcceptedFriendIds } from "../models/friend.model.js";

/** Tell a user's accepted friends that they came online / went offline. */
async function broadcastPresence(userId, online) {
  try {
    const friendIds = await getAcceptedFriendIds(userId);
    for (const fid of friendIds) emitToUser(fid, "presence:update", { userId, online });
  } catch {
    /* ignore */
  }
}

/**
 * Attach Socket.IO to the existing HTTP server (shares the port with Express).
 */
export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
      credentials: true,
    },
  });
  setIO(io);
  matchmaking.startMatchmakingLoop(io); // single pairing loop

  io.use(socketAuth);

  io.on("connection", (socket) => {
    // Presence: join a per-user room and mark online.
    socket.join(userRoom(socket.user.id));
    if (presence.addConnection(socket.user.id)) broadcastPresence(socket.user.id, true);

    // Game events
    socket.on("game:create", (p, ack) => gm.createGame(io, socket, p, ack));
    socket.on("game:join", (p, ack) => gm.joinGame(io, socket, p, ack));
    socket.on("game:resync", (p, ack) => gm.resync(io, socket, p, ack));
    socket.on("game:move", (p, ack) => gm.move(io, socket, p, ack));
    socket.on("game:resign", (p) => gm.resign(io, socket, p));
    socket.on("game:draw-offer", (p) => gm.offerDraw(io, socket, p));
    socket.on("game:draw-accept", (p) => gm.acceptDraw(io, socket, p));
    socket.on("game:draw-decline", (p) => gm.declineDraw(io, socket, p));
    socket.on("game:takeback-offer", (p) => gm.offerTakeback(io, socket, p));
    socket.on("game:takeback-accept", (p) => gm.acceptTakeback(io, socket, p));
    socket.on("game:takeback-decline", (p) => gm.declineTakeback(io, socket, p));
    socket.on("game:abort", (p) => gm.abortGame(io, socket, p));
    socket.on("game:rematch-offer", (p) => gm.offerRematch(io, socket, p));
    socket.on("game:chat", (p) => gm.chat(io, socket, p));
    socket.on("game:leave", (p) => gm.leaveGame(io, socket, p));

    // Spectator lobby
    socket.on("lobby:list", (ack) => lobby.listGames(ack));

    // Direct challenges
    socket.on("challenge:send", (p) => social.sendChallenge(io, socket, p));
    socket.on("challenge:accept", (p) => social.acceptChallenge(io, socket, p));
    socket.on("challenge:decline", (p) => social.declineChallenge(io, socket, p));

    // Matchmaking (queue-based)
    socket.on("matchmaking:join", (p) => matchmaking.joinQueue(io, socket, p));
    socket.on("matchmaking:cancel", () => matchmaking.cancel(io, socket));

    socket.on("disconnect", () => {
      gm.handleDisconnect(io, socket);
      matchmaking.handleDisconnect(socket);
      if (presence.removeConnection(socket.user.id)) broadcastPresence(socket.user.id, false);
    });
  });

  return io;
}
