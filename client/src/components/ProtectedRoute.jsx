import { Navigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext.jsx";

/**
 * Guards routes that require login. While the initial /me check is running we
 * show nothing (avoids a flash of the login page for already-authed users).
 * If there's no user afterwards, redirect to /login.
 */
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return <p>Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
