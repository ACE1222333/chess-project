import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext.jsx";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="page" style={{ maxWidth: 720 }}>
      <div className="spread">
        <h1 style={{ margin: 0 }}>♟ Dashboard</h1>
        <button className="btn-sm" onClick={handleLogout}>Log out</button>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="spread">
          <div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{user.username}</div>
            <div className="muted">{user.email}</div>
          </div>
          <div className="center">
            <div style={{ fontSize: 28, fontWeight: 700, color: "var(--accent)" }}>{user.rating}</div>
            <div className="muted" style={{ fontSize: 12 }}>rating</div>
          </div>
        </div>
      </div>

      <h2 style={{ fontSize: 18, marginTop: 24 }}>Play</h2>
      <div className="row">
        <Link to="/play/online" className="card" style={{ flex: "1 1 200px", textDecoration: "none" }}>
          <div style={{ fontSize: 22 }}>🌐 Play Online</div>
          <div className="muted">Create or join a game by code</div>
        </Link>
        <Link to="/play/local" className="card" style={{ flex: "1 1 200px", textDecoration: "none" }}>
          <div style={{ fontSize: 22 }}>♟ Local Play</div>
          <div className="muted">Two players, one screen</div>
        </Link>
        <Link to="/history" className="card" style={{ flex: "1 1 200px", textDecoration: "none" }}>
          <div style={{ fontSize: 22 }}>📜 Match History</div>
          <div className="muted">Review &amp; replay past games</div>
        </Link>
        <Link to="/friends" className="card" style={{ flex: "1 1 200px", textDecoration: "none" }}>
          <div style={{ fontSize: 22 }}>👥 Friends</div>
          <div className="muted">Requests, online status, challenges</div>
        </Link>
        <Link to={`/u/${user.username}`} className="card" style={{ flex: "1 1 200px", textDecoration: "none" }}>
          <div style={{ fontSize: 22 }}>🪪 My Profile</div>
          <div className="muted">Bio, rating, record</div>
        </Link>
      </div>
    </div>
  );
}
