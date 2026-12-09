import type { Server as SocketIOServer } from "socket.io";

const globalForSocket = globalThis as unknown as {
  __io?: SocketIOServer;
  __onlineUsers?: Map<string, Set<string>>;
};

export function getIO(): SocketIOServer | null {
  return globalForSocket.__io ?? null;
}

export function getOnlineUsersMap(): Map<string, Set<string>> {
  if (!globalForSocket.__onlineUsers) {
    globalForSocket.__onlineUsers = new Map<string, Set<string>>();
  }
  return globalForSocket.__onlineUsers;
}

export function getOnlineUserIds(): string[] {
  const map = getOnlineUsersMap();
  return Array.from(map.keys());
}

export function emitSocketEvent(event: string, payload: unknown): void {
  const io = getIO();
  if (!io) return;
  io.emit(event, payload);
}

export function emitToRole3(event: string, payload: unknown): void {
  const io = getIO();
  if (!io) return;
  io.to("role:3").emit(event, payload);
}

export function emitToUser(
  userId: string,
  event: string,
  payload: unknown
): void {
  const io = getIO();
  if (!io) return;
  io.to(`user:${userId}`).emit(event, payload);
}

export async function kickUserSockets(
  userId: string,
  reason = "Dein Account wurde deaktiviert"
): Promise<void> {
  const io = getIO();
  if (!io) return;

  const room = `user:${userId}`;
  io.to(room).emit("user:kicked", { reason });

  const sockets = await io.in(room).fetchSockets();
  for (const s of sockets) {
    s.disconnect(true);
  }
}
