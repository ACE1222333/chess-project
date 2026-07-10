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
import BrandMark from "../components/BrandMark.jsx";
import { formatMemberSince, formatRelativeTime } from "../utils/relativeTime.js";

const OUTCOME_COLOR = { Win: "var(--success)", Loss: "var(--danger)", Draw: "var(--text-secondary)" };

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
  const gamesPlayed = record.wins + record.losses + record.draws;

  return (
    <div className="dashboard">
      <header className="app-header narrow">
        <BackLink to="/dashboard">Dashboard</BackLink>
        <span className="app-wordmark">
          <BrandMark size={18} /> AcesChessPlayground
        </span>
      </header>

      <div className="dashboard-body" style={{ maxWidth: 900 }}>
        <div className="profile-banner" style={{ marginBottom: 28 }}>
          <div className="avatar-circle" style={{ width: 76, height: 76, fontSize: 30 }}>
            {profile.username.charAt(0).toUpperCase()}
          </div>
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 26 }}>
              {!profile.isSelf && <span className={`dot ${rel?.online || profile.online ? "online" : "offline"}`} />}
              {profile.username}
            </div>
            <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
              {formatMemberSince(profile.createdAt)}
            </div>
          </div>
          <div className="center">
            <div style={{ fontFamily: "var(--font-display)", fontSize: 38, fontWeight: 600, color: "var(--accent)", lineHeight: 1 }}>
              {profile.rating}
            </div>
            <div className="eyebrow" style={{ fontSize: 11, marginTop: 6 }}>Rating</div>
          </div>
        </div>

        <div className="setup-card" style={{ marginBottom: 28 }}>
          {editingBio ? (
            <>
              <textarea
                value={bioDraft}
                maxLength={280}
                onChange={(e) => setBioDraft(e.target.value)}
                style={{ width: "100%", minHeight: 60, resize: "vertical", font: "inherit" }}
              />
              <div className="control-grid" style={{ marginTop: 10 }}>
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

        <div className="stat-strip" style={{ marginBottom: 36 }}>
          <div>
            <div className="stat-strip-num">{gamesPlayed}</div>
            <div className="stat-strip-label">Games played</div>
          </div>
          <div>
            <div className="stat-strip-num" style={{ color: "var(--success)" }}>{record.wins}</div>
            <div className="stat-strip-label">Wins</div>
          </div>
          <div>
            <div className="stat-strip-num" style={{ color: "var(--danger)" }}>{record.losses}</div>
            <div className="stat-strip-label">Losses</div>
          </div>
          <div>
            <div className="stat-strip-num">{record.draws}</div>
            <div className="stat-strip-label">Draws</div>
          </div>
        </div>

        <div className="section-label">Recent games</div>
        {profile.recentGames.length === 0 && <p className="muted">No games yet.</p>}
        {profile.recentGames.length > 0 && (
          <div className="bordered-list">
            {profile.recentGames.map((g) => (
              <Link key={g.id} to={`/replay/${g.id}`} className="bordered-list-row" style={{ gridTemplateColumns: "1fr auto auto" }}>
                <span style={{ fontSize: 14 }}>
                  vs. <strong>{g.opponent}</strong>
                </span>
                <span style={{ fontSize: 12, fontWeight: 600, color: OUTCOME_COLOR[g.outcome] || "var(--text-secondary)" }}>
                  {g.outcome?.toUpperCase()}
                </span>
                <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{formatRelativeTime(g.endedAt)}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
