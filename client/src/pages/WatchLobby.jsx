import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { getSocket } from "../socket.js";
import BackLink from "../components/BackLink.jsx";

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
    <div className="page" style={{ maxWidth: 760 }}>
      <div className="spread">
        <h1 style={{ margin: 0 }}>Watch Games</h1>
        <BackLink to="/dashboard">Dashboard</BackLink>
      </div>

      {!games && <p className="muted">Loading…</p>}
      {games && games.length === 0 && (
        <p className="muted">No games in progress right now.</p>
      )}

      {games && games.length > 0 && (
        <div className="card" style={{ marginTop: 16, padding: 0, overflow: "hidden" }}>
          <table>
            <thead>
              <tr>
                <th>White</th>
                <th>Black</th>
                <th>Time</th>
                <th>Mode</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {games.map((g) => (
                <tr key={g.code}>
                  <td>
                    {g.white?.username || "…waiting"}{" "}
                    {g.white?.rating != null && <span className="muted">({g.white.rating})</span>}
                  </td>
                  <td>
                    {g.black?.username || "…waiting"}{" "}
                    {g.black?.rating != null && <span className="muted">({g.black.rating})</span>}
                  </td>
                  <td>{g.timeControl === "unlimited" ? "No clock" : g.timeControl}</td>
                  <td className="muted">{g.isRated ? "Rated" : "Casual"}</td>
                  <td>
                    <Link to={`/play/online/${g.code}`}>Watch</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
