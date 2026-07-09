import { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Globe, Swords, ScrollText, Eye, Users, IdCard } from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";
import { gsap, useGSAP } from "../lib/motion/gsapConfig.js";
import BrandMark from "../components/BrandMark.jsx";

const NAV_ITEMS = [
  { to: "/play/online", icon: Globe, title: "Play Online", desc: "Create or join a game by code" },
  { to: "/play/local", icon: Swords, title: "Local Play", desc: "Two players, one screen" },
  { to: "/history", icon: ScrollText, title: "Match History", desc: "Review & replay past games" },
  { to: "/watch", icon: Eye, title: "Watch Games", desc: "Spectate ongoing matches live" },
  { to: "/friends", icon: Users, title: "Friends", desc: "Requests, online status, challenges" },
];

export default function Dashboard() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const rootRef = useRef(null);

  // Rating updates happen server-side after a rated game ends; re-fetch on
  // every dashboard visit so it doesn't show a stale value from login time.
  useEffect(() => {
    refreshUser();
  }, []);

  // A single, fast one-time entrance — no scroll-triggering, no pinning, no
  // custom cursor. This page gets visited constantly (after every game), so
  // it needs to feel snappy every time, not like a show.
  useGSAP(
    () => {
      gsap.from(".dash-header, .dash-banner, .dash-card", {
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

  return (
    <div className="dashboard" ref={rootRef}>
      <header className="dash-header">
        <span className="dash-logo">
          <BrandMark size={20} /> AcesChessPlayground
        </span>
        <button className="btn-sm" onClick={handleLogout}>Log out</button>
      </header>

      <div className="dash-banner">
        <div>
          <div className="dash-welcome">Welcome back, {user.username}</div>
          <div className="muted">{user.email}</div>
        </div>
        <div className="dash-rating">
          <div className="dash-rating-num">{user.rating}</div>
          <div className="muted" style={{ fontSize: 12 }}>rating</div>
        </div>
      </div>

      <h2 className="dash-section-title">Play</h2>
      <div className="dash-grid">
        {NAV_ITEMS.map((item) => (
          <Link key={item.to} to={item.to} className="dash-card">
            <div className="dash-card-icon"><item.icon size={26} /></div>
            <div className="dash-card-title">{item.title}</div>
            <div className="muted">{item.desc}</div>
          </Link>
        ))}
        <Link to={`/u/${user.username}`} className="dash-card">
          <div className="dash-card-icon"><IdCard size={26} /></div>
          <div className="dash-card-title">My Profile</div>
          <div className="muted">Bio, rating, record</div>
        </Link>
      </div>
    </div>
  );
}
