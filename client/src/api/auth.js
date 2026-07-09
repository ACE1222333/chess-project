/**
 * Thin API helpers for auth. All requests use credentials:"include" so the
 * browser sends/receives the httpOnly auth cookie. URLs are relative ("/api/...")
 * and proxied to the backend by Vite in dev (see vite.config.js).
 */

async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // no/invalid JSON body
  }

  if (!res.ok) {
    const message = data?.error || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}

export function apiRegister(username, email, password) {
  return request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ username, email, password }),
  });
}

export function apiLogin(email, password) {
  return request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function apiLogout() {
  return request("/api/auth/logout", { method: "POST" });
}

export function apiMe() {
  return request("/api/auth/me");
}
