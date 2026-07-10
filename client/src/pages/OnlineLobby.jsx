import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import { getSocket } from "../socket.js";
import BackLink from "../components/BackLink.jsx";
import BrandMark from "../components/BrandMark.jsx";

// minutes|increment presets, grouped by category.
const TIME_CONTROL_GROUPS = [
  { group: "Bullet", items: [["1+0", "1|0"], ["2+1", "2|1"]] },
  { group: "Blitz", items: [["3+0", "3|0"], ["3+2", "3|2"], ["5+0", "5|0"]] },
  { group: "Rapid", items: [["10+0", "10|0"], ["15+10", "15|10"]] },
  { group: "Classical", items: [["30+0", "30|0"]] },
  { group: "Casual", items: [["unlimited", "No clock"]] },
];
const TIME_CONTROL_OPTIONS = TIME_CONTROL_GROUPS.flatMap((g) => g.items);

export default function OnlineLobby() {
  const navigate = useNavigate();
  const [timeControl, setTimeControl] = useState("5+0");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Matchmaking state
  const [searching, setSearching] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [matchFound, setMatchFound] = useState(null); // { code, color, opponent }
  const searchingRef = useRef(false);

  // Matchmaking socket listeners.
  useEffect(() => {
    const socket = getSocket();
    const onFound = (m) => {
      setSearching(false);
      searchingRef.current = false;
      setMatchFound(m);
      // Brief "Match found" transition, then load the board.
      setTimeout(() => navigate(`/play/online/${m.code}`), 1600);
    };
    const onCancelled = () => {
      setSearching(false);
      searchingRef.current = false;
    };
    socket.on("match:found", onFound);
    socket.on("matchmaking:cancelled", onCancelled);
    return () => {
      socket.off("match:found", onFound);
      socket.off("matchmaking:cancelled", onCancelled);
      // Leave the queue if we navigate away while still searching.
      if (searchingRef.current) socket.emit("matchmaking:cancel");
    };
  }, [navigate]);

  // Elapsed-time ticker while searching.
  useEffect(() => {
    if (!searching) return;
    setElapsed(0);
    const started = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);
    return () => clearInterval(id);
  }, [searching]);

  function startMatchmaking() {
    setError(null);
    setSearching(true);
    searchingRef.current = true;
    getSocket().emit("matchmaking:join", { timeControl });
  }
  function cancelMatchmaking() {
    getSocket().emit("matchmaking:cancel");
    setSearching(false);
    searchingRef.current = false;
  }

  function createGame() {
    setError(null);
    setBusy(true);
    getSocket().emit("game:create", { timeControl }, (res) => {
      setBusy(false);
      if (res?.error) return setError(res.error);
      navigate(`/play/online/${res.code}`);
    });
  }

  function joinGame(e) {
    e.preventDefault();
    setError(null);
    const c = joinCode.trim().toUpperCase();
    if (!c) return;
    setBusy(true);
    getSocket().emit("game:join", { code: c }, (res) => {
      setBusy(false);
      if (res?.error) return setError(res.error);
      navigate(`/play/online/${res.code}`);
    });
  }

  return (
    <div className="dashboard">
      <header className="app-header narrow">
        <BackLink to="/dashboard">Dashboard</BackLink>
        <span className="app-wordmark">
          <BrandMark size={18} /> AcesChessPlayground
        </span>
      </header>

      <div className="dashboard-body" style={{ maxWidth: 900 }}>
        <div className="center" style={{ marginBottom: 36 }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>Play Online</div>
          <h1 style={{ margin: 0 }}>Find your next opponent</h1>
        </div>

        {error && <p className="error-text" style={{ marginBottom: 20 }}>{error}</p>}

        <div className="featured-card center" style={{ marginBottom: 20 }}>
          <div className="setup-card-label">Quick match — pick a time control</div>
          <div className="chip-row" style={{ justifyContent: "center", marginBottom: 26 }}>
            {TIME_CONTROL_OPTIONS.map(([value, label]) => (
              <button
                key={value}
                className={`chip${timeControl === value ? " active" : ""}`}
                onClick={() => setTimeControl(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <button className="featured-cta" style={{ border: "none", fontSize: 15, padding: "14px 30px" }} onClick={() => startMatchmaking()}>
            Find opponent <ArrowRight size={14} />
          </button>
        </div>

        <div className="row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <div className="setup-card">
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>Create private game</div>
            <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>Get a code and send it to a friend.</p>
            <button className="btn-block" onClick={createGame} disabled={busy}>Create</button>
          </div>
          <div className="setup-card">
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>Join by code</div>
            <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>Enter a code someone shared with you.</p>
            <form onSubmit={joinGame} style={{ display: "flex", gap: 8 }}>
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                maxLength={6}
                style={{ textTransform: "uppercase", fontFamily: "monospace" }}
              />
              <button type="submit" disabled={busy || !joinCode.trim()}>Join</button>
            </form>
          </div>
        </div>
      </div>

      {/* Searching overlay */}
      {searching && (
        <div className="modal-overlay">
          <div className="card center" style={{ maxWidth: 320 }}>
            <div className="spinner" />
            <p style={{ fontWeight: 600, marginBottom: 4 }}>Searching for opponent…</p>
            <p className="muted" style={{ marginTop: 0 }}>
              {timeControl === "unlimited" ? "No clock" : timeControl} · {elapsed}s
            </p>
            <button onClick={cancelMatchmaking}>Cancel</button>
          </div>
        </div>
      )}

      {/* Match found transition */}
      {matchFound && (
        <div className="modal-overlay">
          <div className="card center" style={{ maxWidth: 320 }}>
            <p style={{ color: "var(--success)", fontWeight: 700, fontSize: 18, marginTop: 0 }}>
              Match found!
            </p>
            <p style={{ margin: "6px 0" }}>
              vs <strong>{matchFound.opponent.username}</strong>{" "}
              <span className="muted">({matchFound.opponent.rating})</span>
            </p>
            <p className="muted" style={{ margin: 0 }}>
              You play {matchFound.color === "w" ? "White" : "Black"} · loading…
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
