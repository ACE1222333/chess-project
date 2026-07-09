import "dotenv/config";
import dns from "node:dns";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

// See db/migrate.js for why: avoids a blank AggregateError when connecting to
// MySQL over a container platform's private network (e.g. Railway).
dns.setDefaultResultOrder("ipv4first");

import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./routes/auth.routes.js";
import gameRoutes from "./routes/game.routes.js";
import friendRoutes from "./routes/friend.routes.js";
import userRoutes from "./routes/user.routes.js";
import { initSocket } from "./socket/index.js";

const app = express();

// --- Core middleware ---
// credentials:true is required so the browser sends/receives the auth cookie.
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// --- Routes ---
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/game", gameRoutes);
app.use("/api/friends", friendRoutes);
app.use("/api/users", userRoutes);

if (process.env.NODE_ENV === "production") {
  // Serve the built React app and hand any non-API route to it, so client-side
  // routes (e.g. /play/online/ABC123) work on a hard refresh or direct link.
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = path.join(__dirname, "..", "..", "client", "dist");
  app.use(express.static(clientDist));
  app.get(/^\/(?!api|socket\.io).*/, (req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
} else {
  // Dev: the client runs separately via Vite, so just confirm the API is up.
  app.get("/", (req, res) => {
    res.json({ message: "Chess platform API. Try GET /api/health" });
  });
}

// --- 404 fallback ---
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// --- Central error handler ---
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

// Wrap Express in an HTTP server so Socket.IO can share the same port.
const httpServer = createServer(app);
initSocket(httpServer);

const PORT = Number(process.env.PORT) || 4000;
httpServer.listen(PORT, () => {
  console.log(`[server] Listening on http://localhost:${PORT} (HTTP + Socket.IO)`);
});
