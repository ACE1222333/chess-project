import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { apiGetHistory } from "../api/games.js";
import BackLink from "../components/BackLink.jsx";
import BrandMark from "../components/BrandMark.jsx";
import { formatRelativeTime } from "../utils/relativeTime.js";

const OUTCOME_COLOR = { Win: "var(--success)", Loss: "var(--danger)", Draw: "var(--text-secondary)" };
const FILTERS = ["All", "Wins", "Losses", "Draws"];

export default function MatchHistory() {
  const [games, setGames] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    apiGetHistory()
      .then((data) => setGames(data.games))
      .catch((err) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    if (!games) return games;
    if (filter === "All") return games;
    const outcome = filter.slice(0, -1); // "Wins" -> "Win", etc.
    return games.filter((g) => g.outcome === outcome);
  }, [games, filter]);

  return (
    <div className="dashboard">
      <header className="app-header narrow">
        <BackLink to="/dashboard">Dashboard</BackLink>
        <span className="app-wordmark">
          <BrandMark size={18} /> AcesChessPlayground
        </span>
      </header>

      <div className="dashboard-body" style={{ maxWidth: 900 }}>
        <div className="spread" style={{ marginBottom: 22, flexWrap: "wrap", gap: 12 }}>
          <h1 style={{ margin: 0 }}>Match history</h1>
          <div className="chip-row">
            {FILTERS.map((f) => (
              <button
                key={f}
                className={`chip${filter === f ? " active" : ""}`}
                style={{ padding: "7px 14px", fontSize: 13 }}
                onClick={() => setFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="error-text">{error}</p>}
        {!error && !games && <p className="muted">Loading…</p>}
        {games && games.length === 0 && (
          <p className="muted">No games yet. Finish an online game and it&apos;ll appear here.</p>
        )}
        {games && games.length > 0 && filtered.length === 0 && (
          <p className="muted">No {filter.toLowerCase()} yet.</p>
        )}

        {filtered && filtered.length > 0 && (
          <div className="bordered-list">
            <div className="bordered-list-head" style={{ gridTemplateColumns: "1fr 90px 90px 120px 150px" }}>
              <span>Opponent</span>
              <span>Result</span>
              <span>Mode</span>
              <span>Date</span>
              <span></span>
            </div>
            {filtered.map((g) => (
              <div key={g.id} className="bordered-list-row" style={{ gridTemplateColumns: "1fr 90px 90px 120px 150px" }}>
                <span style={{ fontSize: 14 }}>
                  <strong>{g.opponent}</strong> <span className="muted">{g.color}</span>
                </span>
                <span style={{ fontWeight: 600, fontSize: 13, color: OUTCOME_COLOR[g.outcome] || "var(--text-secondary)" }}>
                  {g.outcome}
                </span>
                <span className="muted" style={{ fontSize: 13 }}>{g.isRated ? "Rated" : "Casual"}</span>
                <span className="muted" style={{ fontSize: 13 }}>{formatRelativeTime(g.endedAt)}</span>
                <span style={{ fontSize: 13, whiteSpace: "nowrap" }}>
                  <Link to={`/replay/${g.id}`} style={{ color: "var(--accent)" }}>Review →</Link>
                  {" · "}
                  <Link to={`/analysis/${g.id}`} style={{ color: "var(--accent)" }}>Analyze</Link>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
