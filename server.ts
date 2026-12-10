import "./src/lib/bootstrap";
import { createServer } from "http";
import fs from "fs";
import path from "path";
import { parse } from "url";
import next from "next";
import { Server as SocketIOServer } from "socket.io";
import { getSessionFromToken, SESSION_COOKIE_NAME } from "./src/lib/auth";
import { getOnlineUsersMap } from "./src/lib/socket-server";
import { ensureInitialAdmin } from "./prisma/seed";
import { startAppointmentReminderLoop } from "./src/lib/discord-notify";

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

  const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
  const mimeTypes: Record<string, string> = {
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".pdf": "application/pdf",
    ".svg": "image/svg+xml",
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
  };

  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url || "/", true);
    const pathname = parsedUrl.pathname || "/";

    // Serve dynamically uploaded files directly so production mode never 404s
    if (pathname.startsWith("/uploads/")) {
      const relPath = decodeURIComponent(pathname.slice("/uploads/".length));
      const filePath = path.resolve(uploadsRoot, relPath);
      if (filePath.startsWith(uploadsRoot + path.sep)) {
        fs.stat(filePath, (err, stat) => {
          if (err || !stat.isFile()) {
            res.statusCode = 404;
            res.end("Not Found");
            return;
          }
          const ext = path.extname(filePath).toLowerCase();
          res.setHeader(
            "Content-Type",
            mimeTypes[ext] || "application/octet-stream"
          );
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          res.setHeader("X-Content-Type-Options", "nosniff");
          if (ext === ".html" || ext === ".htm") {
            res.setHeader(
              "Content-Security-Policy",
              "default-src 'self' data: https: 'unsafe-inline'; script-src 'none'; object-src 'none';"
            );
          }
          fs.createReadStream(filePath).pipe(res);
        });
        return;
      }
    }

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
    startAppointmentReminderLoop();
  });
});
