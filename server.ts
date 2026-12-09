import "./src/lib/bootstrap";
import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { Server as SocketIOServer } from "socket.io";
import { getSessionFromToken, SESSION_COOKIE_NAME } from "./src/lib/auth";
import { getOnlineUsersMap } from "./src/lib/socket-server";
import { ensureInitialAdmin } from "./prisma/seed";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || (dev ? "localhost" : "0.0.0.0");
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

function parseCookieHeader(
  cookieHeader: string | undefined
): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) result[key] = val;
  }
  return result;
}

app.prepare().then(async () => {
  // Automatically create initial role_level 3 account if DB has 0 users
  try {
    await ensureInitialAdmin();
  } catch (err) {
    console.warn(
      "Hinweis: Initial-Seed konnte beim Start nicht ausgeführt werden (DB evtl. noch nicht bereit):",
      err instanceof Error ? err.message : err
    );
  }

  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url || "/", true);
    handle(req, res, parsedUrl);
  });

  const io = new SocketIOServer(httpServer, {
    path: "/socket.io",
    pingInterval: 15000,
    pingTimeout: 10000,
    perMessageDeflate: false,
    cors: {
      origin: false,
      credentials: true,
    },
  });

  const globalForSocket = globalThis as unknown as {
    __io?: SocketIOServer;
  };
  globalForSocket.__io = io;

  const onlineUsers = getOnlineUsersMap();

  // Authenticate every WebSocket connection against the live DB session
  io.use(async (socket, nextMiddleware) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      const token = cookies[SESSION_COOKIE_NAME];
      const session = await getSessionFromToken(token);

      if (!session) {
        return nextMiddleware(new Error("UNAUTHORIZED"));
      }

      socket.data.user = session.user;
      socket.data.sessionId = session.sessionId;
      return nextMiddleware();
    } catch {
      return nextMiddleware(new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user as {
      id: string;
      role_level: number;
      username: string;
    };

    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role_level}`);

    let userSockets = onlineUsers.get(user.id);
    if (!userSockets) {
      userSockets = new Set<string>();
      onlineUsers.set(user.id, userSockets);
    }
    userSockets.add(socket.id);

    io.emit("presence:update", Array.from(onlineUsers.keys()));

    socket.on("disconnect", () => {
      const current = onlineUsers.get(user.id);
      if (current) {
        current.delete(socket.id);
        if (current.size === 0) {
          onlineUsers.delete(user.id);
        }
      }
      io.emit("presence:update", Array.from(onlineUsers.keys()));
    });
  });

  httpServer.listen(port, () => {
    console.log(
      `> Fraktionsverwaltung läuft auf http://${hostname}:${port} (${dev ? "dev" : "prod"})`
    );
  });
});
