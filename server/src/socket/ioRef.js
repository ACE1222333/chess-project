/**
 * Holds the Socket.IO server instance so non-socket code (HTTP controllers) can
 * push realtime events. Each socket joins a `user:<id>` room on connect, so we
 * can emit to a specific user across all their tabs.
 */
let io = null;

export const setIO = (instance) => {
  io = instance;
};
export const getIO = () => io;

export const userRoom = (userId) => `user:${userId}`;

/** Emit an event to every socket belonging to a user. */
export function emitToUser(userId, event, payload) {
  if (io) io.to(userRoom(userId)).emit(event, payload);
}
