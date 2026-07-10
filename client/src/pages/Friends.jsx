import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  apiGetFriends,
  apiSendFriendRequest,
  apiAcceptFriend,
  apiRemoveFriend,
} from "../api/social.js";
import { getSocket } from "../socket.js";
import ChallengeButton from "../components/ChallengeButton.jsx";
import BackLink from "../components/BackLink.jsx";
import BrandMark from "../components/BrandMark.jsx";

export default function Friends() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [username, setUsername] = useState("");
  const [msg, setMsg] = useState(null);

  const load = useCallback(() => {
    apiGetFriends().then(setData).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    const socket = getSocket();
    // Refresh on friend changes and presence updates.
    const refresh = () => load();
    socket.on("friends:update", refresh);
    socket.on("presence:update", refresh);
    return () => {
      socket.off("friends:update", refresh);
      socket.off("presence:update", refresh);
    };
  }, [load]);

  async function addFriend(e) {
    e.preventDefault();
    setMsg(null);
    try {
      const r = await apiSendFriendRequest(username.trim());
      setMsg(r.status === "accepted" ? "You're now friends!" : "Request sent.");
      setUsername("");
      load();
    } catch (err) {
      setMsg(err.message);
    }
  }

  async function accept(id) { await apiAcceptFriend(id); load(); }
  async function remove(id) { await apiRemoveFriend(id); load(); }

  return (
    <div className="dashboard">
      <header className="app-header narrow">
        <BackLink to="/dashboard">Dashboard</BackLink>
        <span className="app-wordmark">
          <BrandMark size={18} /> AcesChessPlayground
        </span>
      </header>

      <div className="dashboard-body" style={{ maxWidth: 900 }}>
        <h1 style={{ margin: "0 0 30px" }}>Friends</h1>

        {error && <p className="error-text">{error}</p>}

        <div className="setup-card" style={{ marginBottom: 36 }}>
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>Add a friend</div>
          <form onSubmit={addFriend} style={{ display: "flex", gap: 8 }}>
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" />
            <button className="btn-primary" type="submit" disabled={!username.trim()}>Send request</button>
          </form>
          {msg && <p className="muted" style={{ marginBottom: 0, marginTop: 10 }}>{msg}</p>}
        </div>

        {data?.incoming?.length > 0 && (
          <>
            <div className="section-label">Requests</div>
            <div className="bordered-list" style={{ marginBottom: 36 }}>
              {data.incoming.map((u) => (
                <div key={u.id} className="bordered-list-row" style={{ gridTemplateColumns: "1fr auto" }}>
                  <span style={{ fontSize: 14 }}>
                    <Link to={`/u/${u.username}`}><strong>{u.username}</strong></Link>{" "}
                    <span className="muted">wants to connect</span>
                  </span>
                  <span style={{ display: "flex", gap: 8 }}>
                    <button className="btn-sm btn-primary" onClick={() => accept(u.id)}>Accept</button>
                    <button className="btn-sm" onClick={() => remove(u.id)}>Decline</button>
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="section-label">Your friends{data ? ` — ${data.friends.length}` : ""}</div>
        {!data && <p className="muted">Loading…</p>}
        {data && data.friends.length === 0 && <p className="muted">No friends yet.</p>}
        {data && data.friends.length > 0 && (
          <div className="bordered-list">
            {data.friends.map((f) => (
              <div key={f.id} className="bordered-list-row" style={{ gridTemplateColumns: "1fr auto" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 10, fontSize: 14 }}>
                  <span className={`dot ${f.online ? "online" : "offline"}`} style={{ margin: 0 }} />
                  <Link to={`/u/${f.username}`}><strong>{f.username}</strong></Link>
                  <span className="muted">{f.rating}{!f.online && " · offline"}</span>
                </span>
                <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <ChallengeButton userId={f.id} disabled={!f.online} />
                  <button className="btn-sm" onClick={() => remove(f.id)}>Remove</button>
                </span>
              </div>
            ))}
          </div>
        )}

        {data?.outgoing?.length > 0 && (
          <>
            <div className="section-label" style={{ marginTop: 36 }}>Pending (sent)</div>
            <div className="bordered-list">
              {data.outgoing.map((u) => (
                <div key={u.id} className="bordered-list-row" style={{ gridTemplateColumns: "1fr auto" }}>
                  <Link to={`/u/${u.username}`}>{u.username}</Link>
                  <button className="btn-sm" onClick={() => remove(u.id)}>Cancel</button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
