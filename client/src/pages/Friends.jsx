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
    <div className="page" style={{ maxWidth: 640 }}>
      <div className="spread">
        <h1 style={{ margin: 0 }}>Friends</h1>
        <BackLink to="/dashboard">Dashboard</BackLink>
      </div>

      {error && <p className="error-text">{error}</p>}

      <div className="card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Add a friend</h2>
        <form onSubmit={addFriend} style={{ display: "flex", gap: 8 }}>
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" />
          <button className="btn-primary" type="submit" disabled={!username.trim()}>Send request</button>
        </form>
        {msg && <p className="muted" style={{ marginBottom: 0 }}>{msg}</p>}
      </div>

      {data?.incoming?.length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 18 }}>Friend requests</h2>
          {data.incoming.map((u) => (
            <div key={u.id} className="spread" style={{ padding: "6px 0" }}>
              <Link to={`/u/${u.username}`}>{u.username}</Link>
              <span className="control-grid">
                <button className="btn-sm btn-primary" onClick={() => accept(u.id)}>Accept</button>
                <button className="btn-sm" onClick={() => remove(u.id)}>Decline</button>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Your friends</h2>
        {!data && <p className="muted">Loading…</p>}
        {data && data.friends.length === 0 && <p className="muted">No friends yet.</p>}
        {data?.friends.map((f) => (
          <div key={f.id} className="spread" style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
            <div>
              <span className={`dot ${f.online ? "online" : "offline"}`} />
              <Link to={`/u/${f.username}`}>{f.username}</Link>
              <span className="muted"> ({f.rating})</span>
            </div>
            <span className="control-grid">
              <ChallengeButton userId={f.id} disabled={!f.online} />
              <button className="btn-sm" onClick={() => remove(f.id)}>Remove</button>
            </span>
          </div>
        ))}
      </div>

      {data?.outgoing?.length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 18 }}>Pending (sent)</h2>
          {data.outgoing.map((u) => (
            <div key={u.id} className="spread" style={{ padding: "6px 0" }}>
              <Link to={`/u/${u.username}`}>{u.username}</Link>
              <button className="btn-sm" onClick={() => remove(u.id)}>Cancel</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
