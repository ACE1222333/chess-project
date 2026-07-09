import { Navigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext.jsx";
import Landing from "../pages/Landing.jsx";

/**
 * The inverse of ProtectedRoute: a logged-in user hitting "/" goes straight
 * to their dashboard instead of seeing the marketing landing page again.
 */
export default function PublicHome() {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return <Landing />;
}
