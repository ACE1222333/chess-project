/**
 * API helpers for match history & replay. Uses the same credentialed fetch
 * pattern as auth (httpOnly cookie sent automatically).
 */
async function request(path) {
  const res = await fetch(path, { credentials: "include" });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* no body */
  }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

export function apiGetHistory() {
  return request("/api/game/history");
}

export function apiGetGame(id) {
  return request(`/api/game/${id}`);
}
