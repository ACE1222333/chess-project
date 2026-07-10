import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";
import { apiGetProfile } from "../api/social.js";
import { gsap, useGSAP } from "../lib/motion/gsapConfig.js";
import BrandMark from "../components/BrandMark.jsx";
import DecorativeBoard from "../components/DecorativeBoard.jsx";
import { formatRelativeTime, formatMemberSince } from "../utils/relativeTime.js";

const INDEX_ITEMS = [
  { num: "02", to: "/play/local", title: "Local Play", desc: "Two players, one screen" },
  { num: "03", to: "/history", title: "Match History", desc: "Review & replay past games" },
  { num: "04", to: "/watch", title: "Watch Games", desc: "Spectate ongoing matches live" },
  { num: "05", to: "/friends", title: "Friends", desc: "Requests, online status, challenges" },
];

const FORM_COLOR = { Win: "var(--success)", Loss: "var(--danger)", Draw: "var(--text-secondary)" };

/** Length of the leading run of consecutive wins in most-recent-first order. */
function computeWinStreak(recentGames) {
  let streak = 0;
  for (const g of recentGames) {
    if (g.outcome !== "Win") break;
    streak++;
  }
  return streak;
}

export default function Dashboard() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const [profile, setProfile] = useState(null);

  // Rating updates happen server-side after a rated game ends; re-fetch on
  // every dashboard visit so it doesn't show a stale value from login time.
  useEffect(() => {
    refreshUser();
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiGetProfile(user.username)
      .then((d) => {
        if (!cancelled) setProfile(d.profile);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user.username]);

  // A single, fast one-time entrance — no scroll-triggering, no pinning, no
  // custom cursor. This page gets visited constantly (after every game), so
  // it needs to feel snappy every time, not like a show. Deliberately not
  // re-run when `profile` resolves (no `dependencies`) — the recent-games
  // strip that depends on it just appears via normal render instead of
  // re-triggering the opacity fade on already-visible elements below it.
  useGSAP(
    () => {
      gsap.from(".app-header, .hero-row, .featured-card, .index-row, .bordered-list, .profile-banner", {
        opacity: 0,
        y: 14,
        duration: 0.45,
        stagger: 0.05,
        ease: "power2.out",
      });
    },
    { scope: rootRef }
  );

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  const record = profile?.record;
  const gamesPlayed = record ? record.wins + record.losses + record.draws : null;
  const recentGames = profile?.recentGames || [];
  const winStreak = computeWinStreak(recentGames);
  const memberSince = profile?.createdAt ? formatMemberSince(profile.createdAt) : null;

  const subParts = [memberSince, gamesPlayed !== null && `${gamesPlayed} games played`, winStreak >= 2 && `${winStreak}-game win streak`].filter(Boolean);

  return (
    <div className="dashboard" ref={rootRef}>
      <header className="app-header">
        <span className="app-wordmark">
          <BrandMark size={22} /> AcesChessPlayground
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span className="muted" style={{ fontSize: 13 }}>{user.username}</span>
          <button className="btn-sm" onClick={handleLogout}>Log out</button>
        </div>
      </header>

      <div className="dashboard-body">
        <section className="hero-row">
          <div>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Welcome back</div>
            <h1 className="hero-welcome">{user.username}</h1>
            {subParts.length > 0 && <p className="hero-sub">{subParts.join(" · ")}</p>}
          </div>
          <div className="hero-rating">
            <div>
              <div className="hero-rating-num">{user.rating}</div>
              <div className="eyebrow" style={{ marginTop: 6, fontSize: 12 }}>Rating</div>
            </div>
            {recentGames.length > 0 && (
              <div className="form-dots">
                {recentGames.slice(0, 5).map((g) => (
                  <span
                    key={g.id}
                    title={g.outcome}
                    className="form-dot"
                    style={{ background: FORM_COLOR[g.outcome] || "var(--text-secondary)" }}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        <section style={{ padding: "44px 0 8px" }}>
          <div className="section-label">01 — Play</div>

          <Link to="/play/online" className="featured-card" style={{ display: "block", marginBottom: 14, textDecoration: "none", color: "inherit" }}>
            <div className="featured-grid">
              <div>
                <div className="eyebrow" style={{ color: "var(--accent)" }}>Featured</div>
                <div className="featured-title">Play Online</div>
                <div className="featured-desc">
                  Get matched against an opponent near your rating, or challenge a friend by code.
                </div>
              </div>
              <div className="featured-visual">
                <DecorativeBoard cellSize={20} />
                <span className="featured-cta">
                  Find a game <ArrowRight size={14} />
                </span>
              </div>
            </div>
          </Link>

          <div className="index-list">
            {INDEX_ITEMS.map((item) => (
              <Link key={item.to} to={item.to} className="index-row">
                <span className="index-num">{item.num}</span>
                <span>
                  <div className="index-title">{item.title}</div>
                  <div className="index-desc">{item.desc}</div>
                </span>
                <ArrowRight size={16} />
              </Link>
            ))}
          </div>
        </section>

        {recentGames.length > 0 && (
          <section style={{ padding: "40px 0 8px" }}>
            <div className="section-label">02 — Recent games</div>
            <div className="bordered-list">
              {recentGames.slice(0, 5).map((g) => (
                <Link
                  key={g.id}
                  to={`/replay/${g.id}`}
                  className="bordered-list-row"
                  style={{ gridTemplateColumns: "1fr auto auto" }}
                >
                  <span style={{ fontSize: 14 }}>
                    vs. <strong>{g.opponent}</strong>
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: FORM_COLOR[g.outcome] || "var(--text-secondary)" }}>
                    {g.outcome?.toUpperCase()}
                  </span>
                  <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{formatRelativeTime(g.endedAt)}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <Link to={`/u/${user.username}`} className="profile-banner" style={{ marginTop: 40 }}>
          <div className="avatar-circle" style={{ width: 52, height: 52, fontSize: 20 }}>
            {user.username.charAt(0).toUpperCase()}
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 600 }}>My Profile</div>
            <div className="index-desc">Bio, rating history, full record</div>
          </div>
          {record && (
            <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
              {record.wins}W &ndash; {record.losses}L &ndash; {record.draws}D
            </span>
          )}
        </Link>
      </div>
    </div>
  );
}
