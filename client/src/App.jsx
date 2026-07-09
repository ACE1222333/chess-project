import { Navigate, Route, Routes } from "react-router-dom";

import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import LocalPlay from "./pages/LocalPlay.jsx";
import OnlineLobby from "./pages/OnlineLobby.jsx";
import OnlineGame from "./pages/OnlineGame.jsx";
import WatchLobby from "./pages/WatchLobby.jsx";
import MatchHistory from "./pages/MatchHistory.jsx";
import Replay from "./pages/Replay.jsx";
import Analysis from "./pages/Analysis.jsx";
import Friends from "./pages/Friends.jsx";
import Profile from "./pages/Profile.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import PublicHome from "./components/PublicHome.jsx";
import ChallengeManager from "./components/ChallengeManager.jsx";
import { useAuth } from "./context/AuthContext.jsx";

export default function App() {
  const { user } = useAuth();
  return (
    <>
      {user && <ChallengeManager />}
      <Routes>
      <Route path="/" element={<PublicHome />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      {/* Local play works without an account (both players share the screen). */}
      <Route path="/play/local" element={<LocalPlay />} />
      {/* Online play requires login (games are tied to user accounts). */}
      <Route
        path="/play/online"
        element={
          <ProtectedRoute>
            <OnlineLobby />
          </ProtectedRoute>
        }
      />
      <Route
        path="/play/online/:code"
        element={
          <ProtectedRoute>
            <OnlineGame />
          </ProtectedRoute>
        }
      />
      <Route
        path="/watch"
        element={
          <ProtectedRoute>
            <WatchLobby />
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <MatchHistory />
          </ProtectedRoute>
        }
      />
      <Route
        path="/replay/:id"
        element={
          <ProtectedRoute>
            <Replay />
          </ProtectedRoute>
        }
      />
      <Route
        path="/analysis/:id"
        element={
          <ProtectedRoute>
            <Analysis />
          </ProtectedRoute>
        }
      />
      <Route
        path="/friends"
        element={
          <ProtectedRoute>
            <Friends />
          </ProtectedRoute>
        }
      />
      <Route
        path="/u/:username"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      {/* Default: send unknown paths to the dashboard (guard redirects if not authed). */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </>
  );
}
