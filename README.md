# Chess Platform

A full-stack online chess platform (student project), built incrementally in phases.

- **Frontend:** React (Vite)
- **Backend:** Node.js + Express
- **Database:** MySQL

> Current state: **initial skeleton only** — a running client and server wired
> together via a health check. No chess logic, auth, or sockets yet.

## Project structure

```
ChessProject/
  client/                 React frontend (Vite)
    src/
      App.jsx             Landing page (pings backend health)
      main.jsx
  server/                 Node/Express backend
    src/
      index.js            Express app + server entry
      config/db.js        MySQL connection pool
      routes/             Route definitions
      controllers/        Request handlers
      models/             Data-access models (added in Phase 1)
    db/                   SQL schema & migrations (added in Phase 1)
    .env.example          Copy to .env and fill in
  README.md
```

## Prerequisites

- Node.js 18+ (developed on v24)
- MySQL 8+ running locally

> The server **boots without MySQL running** — the health check will just report
> `dbConnected: false`. You only need MySQL once we reach Phase 1.

## Setup

### 1. Backend

```bash
cd server
npm install
cp .env.example .env   # then edit .env with your MySQL credentials
npm run dev            # starts on http://localhost:4000 (nodemon)
```

Verify: open <http://localhost:4000/api/health> — you should see JSON like:

```json
{ "status": "ok", "service": "chess-platform-server", "dbConnected": false, "timestamp": "..." }
```

### 2. Frontend

In a **second terminal**:

```bash
cd client
npm install
npm run dev            # starts on http://localhost:5173
```

Open <http://localhost:5173>. The page shows the backend health-check response,
confirming client ↔ server connectivity. The client proxies `/api/*` requests to
the backend (configured in `client/vite.config.js`).

## Environment variables

Backend config lives in `server/.env` (git-ignored). See `server/.env.example`
for the full list (server port, client origin, and MySQL connection settings).

## Roadmap

1. **Phase 1** — Auth + database schema
2. **Phase 2** — Local chess board (rule enforcement)
3. **Phase 3** — Real-time multiplayer (Socket.IO)
4. **Phase 4** — Match history & replay viewer
5. **Phase 5** — Puzzles
6. **Phase 6** — Solo play vs engine (Stockfish.wasm)
7. **Phase 7** — Polish (ratings, spectator mode, profiles, mobile, themes)
