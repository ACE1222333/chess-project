import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { getSocket } from "../socket.js";
import BackLink from "../components/BackLink.jsx";
import BrandMark from "../components/BrandMark.jsx";

/** List of ongoing matchmaking/challenge games anyone can click into as a spectator. */
export default function WatchLobby() {
  const [games, setGames] = useState(null);

  useEffect(() => {
    const socket = getSocket();
    const fetchList = () => socket.emit("lobby:list", (list) => setGames(list || []));
    fetchList();
    socket.on("lobby:dirty", fetchList);
    return () => socket.off("lobby:dirty", fetchList);
  }, []);

  return (
    <div className="dashboard">
      <header className="app-header narrow">
        <BackLink to="/dashboard">Dashboard</BackLink>
        <span className="app-wordmark">
          <BrandMark size={18} /> AcesChessPlayground
        </span>
      </header>

      <div className="dashboard-body" style={{ maxWidth: 900 }}>
        <div className="spread" style={{ marginBottom: 24 }}>
          <h1 style={{ margin: 0 }}>Live now</h1>
          {games && (
            <span className="muted" style={{ fontSize: 13 }}>
              {games.length} game{games.length === 1 ? "" : "s"} in progress
            </span>
          )}
        </div>

        {!games && <p className="muted">Loading…</p>}
        {games && games.length === 0 && <p className="muted">No games in progress right now.</p>}

        {games && games.length > 0 && (
          <div className="bordered-list">
            {games.map((g) => (
              <Link
                key={g.code}
                to={`/play/online/${g.code}`}
                className="bordered-list-row"
                style={{ gridTemplateColumns: "1fr auto auto auto" }}
              >
                <span style={{ fontSize: 15 }}>
                  <strong>{g.white?.username || "…waiting"}</strong>{" "}
                  {g.white?.rating != null && <span className="muted">({g.white.rating})</span>}
                  {" vs "}
                  <strong>{g.black?.username || "…waiting"}</strong>{" "}
                  {g.black?.rating != null && <span className="muted">({g.black.rating})</span>}
                </span>
                <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  {g.timeControl === "unlimited" ? "No clock" : g.timeControl}
                </span>
                <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  move {Math.max(1, Math.ceil((g.plies || 0) / 2))}
                </span>
                <span style={{ fontSize: 13, color: "var(--accent)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span className="dot online" style={{ margin: 0 }} /> Watch
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
