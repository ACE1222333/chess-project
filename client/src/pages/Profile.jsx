import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  apiGetProfile,
  apiFriendStatus,
  apiSendFriendRequest,
  apiAcceptFriend,
  apiRemoveFriend,
  apiUpdateBio,
} from "../api/social.js";
import { getSocket } from "../socket.js";
import ChallengeButton from "../components/ChallengeButton.jsx";
import BackLink from "../components/BackLink.jsx";

const OUTCOME_COLOR = { Win: "var(--win)", Loss: "var(--loss)", Draw: "var(--draw)" };

export default function Profile() {
  const { username } = useParams();
  const [profile, setProfile] = useState(null);
  const [rel, setRel] = useState(null); // { status, online }
  const [error, setError] = useState(null);
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState("");

  const load = useCallback(() => {
    setError(null);
    apiGetProfile(username)
      .then((d) => {
        setProfile(d.profile);
        setBioDraft(d.profile.bio || "");
        if (!d.profile.isSelf) {
          apiFriendStatus(d.profile.id).then(setRel).catch(() => {});
        }
      })
      .catch((e) => setError(e.message));
  }, [username]);

  useEffect(() => {
    load();
    const socket = getSocket();
    socket.on("friends:update", load);
    socket.on("presence:update", load);
    return () => {
      socket.off("friends:update", load);
      socket.off("presence:update", load);
    };
  }, [load]);

  async function saveBio() {
    await apiUpdateBio(bioDraft);
    setEditingBio(false);
    load();
  }

  async function friendAction(action) {
    if (!profile) return;
    if (action === "add") await apiSendFriendRequest(profile.username);
    if (action === "accept") await apiAcceptFriend(profile.id);
    if (action === "remove") await apiRemoveFriend(profile.id);
    load();
  }

  if (error) {
    return (
      <div className="page-narrow">
        <p className="error-text">{error}</p>
        <BackLink to="/dashboard">Dashboard</BackLink>
      </div>
    );
  }
  if (!profile) return <p className="center" style={{ padding: 40 }}>Loading…</p>;

  const { record } = profile;

  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <div className="spread">
        <h1 style={{ margin: 0 }}>Profile</h1>
        <BackLink to="/dashboard">Dashboard</BackLink>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <div className="avatar" style={{ width: 56, height: 56, fontSize: 24 }}>
            {profile.username.charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 22, fontWeight: 700 }}>
              {!profile.isSelf && <span className={`dot ${rel?.online || profile.online ? "online" : "offline"}`} />}
              {profile.username}
            </div>
            <div className="muted">
              Rating {profile.rating} · Joined {new Date(profile.createdAt).toLocaleDateString()}
            </div>
          </div>
          <div className="center">
            <div style={{ fontWeight: 700 }}>
              <span style={{ color: "var(--win)" }}>{record.wins}W</span>{" "}
              <span style={{ color: "var(--loss)" }}>{record.losses}L</span>{" "}
              <span style={{ color: "var(--draw)" }}>{record.draws}D</span>
            </div>
            <div className="muted" style={{ fontSize: 12 }}>record</div>
          </div>
        </div>

        {/* Bio */}
        <div style={{ marginTop: 14 }}>
          {editingBio ? (
            <>
              <textarea
                value={bioDraft}
                maxLength={280}
                onChange={(e) => setBioDraft(e.target.value)}
                style={{ width: "100%", minHeight: 60, resize: "vertical", font: "inherit" }}
              />
              <div className="control-grid" style={{ marginTop: 6 }}>
                <button className="btn-sm btn-primary" onClick={saveBio}>Save</button>
                <button className="btn-sm" onClick={() => setEditingBio(false)}>Cancel</button>
              </div>
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              {profile.bio || <em>No bio yet.</em>}
              {profile.isSelf && (
                <button className="btn-sm" style={{ marginLeft: 8 }} onClick={() => setEditingBio(true)}>
                  Edit bio
                </button>
              )}
            </p>
          )}
        </div>

        {/* Friend / challenge actions */}
        {!profile.isSelf && rel && (
          <div style={{ marginTop: 14, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            {rel.status === "none" && <button onClick={() => friendAction("add")}>+ Add friend</button>}
            {rel.status === "outgoing" && <button disabled>Request sent</button>}
            {rel.status === "incoming" && (
              <button className="btn-primary" onClick={() => friendAction("accept")}>Accept friend request</button>
            )}
            {rel.status === "friends" && <button onClick={() => friendAction("remove")}>Unfriend</button>}
            <ChallengeButton userId={profile.id} disabled={!rel.online} />
          </div>
        )}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Recent games</h2>
        {profile.recentGames.length === 0 && <p className="muted">No games yet.</p>}
        {profile.recentGames.map((g) => (
          <div key={g.id} className="spread" style={{ padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
            <span>
              vs {g.opponent}{" "}
              <span style={{ color: OUTCOME_COLOR[g.outcome], fontWeight: 700 }}>{g.outcome}</span>
            </span>
            <span className="control-grid">
              <Link to={`/replay/${g.id}`}>Replay</Link>
              <Link to={`/analysis/${g.id}`}>Analyze</Link>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
