import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { getSocket } from "../socket.js";
import BackLink from "../components/BackLink.jsx";

// minutes|increment presets, grouped by category.
const TIME_CONTROL_GROUPS = [
  { group: "Bullet", items: [["1+0", "1|0"], ["2+1", "2|1"]] },
  { group: "Blitz", items: [["3+0", "3|0"], ["3+2", "3|2"], ["5+0", "5|0"]] },
  { group: "Rapid", items: [["10+0", "10|0"], ["15+10", "15|10"]] },
  { group: "Classical", items: [["30+0", "30|0"]] },
  { group: "Casual", items: [["unlimited", "No clock"]] },
];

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

  const tcSelect = (
    <select value={timeControl} onChange={(e) => setTimeControl(e.target.value)}>
      {TIME_CONTROL_GROUPS.map((g) => (
        <optgroup key={g.group} label={g.group}>
          {g.items.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );

  return (
    <div className="page" style={{ maxWidth: 480 }}>
      <div className="spread">
        <h1 style={{ margin: 0 }}>Play Online</h1>
        <BackLink to="/dashboard">Dashboard</BackLink>
      </div>

      {error && <p className="error-text" style={{ marginTop: 12 }}>{error}</p>}

      {/* Quick match (automatic pairing) */}
      <div className="card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Quick match</h2>
        <p className="muted" style={{ marginTop: 0 }}>Get paired with an opponent near your rating.</p>
        <div className="field">
          <label>Time control</label>
          {tcSelect}
        </div>
        <button className="btn-primary btn-block" onClick={startMatchmaking}>▶ Play</button>
      </div>

      {/* Play a friend (room codes) */}
      <div className="card">
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Play a friend</h2>
        <button className="btn-block" onClick={createGame} disabled={busy} style={{ marginBottom: 10 }}>
          Create game &amp; get code
        </button>
        <form onSubmit={joinGame} style={{ display: "flex", gap: 8 }}>
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="ENTER CODE"
            maxLength={6}
            style={{ textTransform: "uppercase", fontFamily: "monospace" }}
          />
          <button type="submit" disabled={busy || !joinCode.trim()}>Join</button>
        </form>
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
