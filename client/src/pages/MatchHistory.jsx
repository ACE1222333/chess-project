import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { apiGetHistory } from "../api/games.js";
import BackLink from "../components/BackLink.jsx";

const OUTCOME_COLOR = { Win: "var(--win)", Loss: "var(--loss)", Draw: "var(--draw)" };

export default function MatchHistory() {
  const [games, setGames] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiGetHistory()
      .then((data) => setGames(data.games))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <div className="spread">
        <h1 style={{ margin: 0 }}>Match History</h1>
        <BackLink to="/dashboard">Dashboard</BackLink>
      </div>

      {error && <p className="error-text" style={{ marginTop: 12 }}>{error}</p>}
      {!error && !games && <p className="muted">Loading…</p>}
      {games && games.length === 0 && (
        <p className="muted">No games yet. Finish an online game and it&apos;ll appear here.</p>
      )}

      {games && games.length > 0 && (
        <div className="card" style={{ marginTop: 16, padding: 0, overflow: "hidden" }}>
          <table>
            <thead>
              <tr>
                <th>Opponent</th>
                <th>Color</th>
                <th>Result</th>
                <th>Time</th>
                <th>Mode</th>
                <th>Date</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {games.map((g) => (
                <tr key={g.id}>
                  <td>{g.opponent}</td>
                  <td>{g.color}</td>
                  <td style={{ fontWeight: 700, color: OUTCOME_COLOR[g.outcome] || "var(--text-muted)" }}>
                    {g.outcome} <span className="muted" style={{ fontWeight: 400 }}>({g.result})</span>
                  </td>
                  <td>{g.timeControl}</td>
                  <td className="muted">{g.isRated ? "Rated" : "Casual"}</td>
                  <td className="muted">{g.endedAt ? new Date(g.endedAt).toLocaleString() : "—"}</td>
                  <td>
                    <Link to={`/replay/${g.id}`}>Replay</Link>
                    {" · "}
                    <Link to={`/analysis/${g.id}`}>Analyze</Link>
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
