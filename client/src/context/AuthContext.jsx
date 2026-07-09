import { createContext, useContext, useEffect, useState } from "react";

import { apiLogin, apiLogout, apiMe, apiRegister } from "../api/auth.js";

const AuthContext = createContext(null);

/**
 * Holds the current user and auth actions. On mount it calls /me to restore
 * the session from the httpOnly cookie — so a page refresh keeps you logged in
 * without the frontend ever touching the token directly.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiMe()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null)) // 401 = not logged in
      .finally(() => setLoading(false));
  }, []);

  /** Re-fetch the logged-in user (e.g. to pick up a rating change from a
   * just-finished rated game — the socket layer updates the DB directly and
   * has no way to push that change into this context on its own). */
  async function refreshUser() {
    try {
      const data = await apiMe();
      setUser(data.user);
    } catch {
      /* ignore — keep whatever we had */
    }
  }

  async function login(email, password) {
    const data = await apiLogin(email, password);
    setUser(data.user);
    return data.user;
  }

  async function register(username, email, password) {
    const data = await apiRegister(username, email, password);
    setUser(data.user);
    return data.user;
  }

  async function logout() {
    await apiLogout();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
