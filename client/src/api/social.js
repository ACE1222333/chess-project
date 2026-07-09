/** API helpers for friends & profiles (credentialed fetch). */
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
    /* no body */
  }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

// --- Friends ---
export const apiGetFriends = () => request("/api/friends");
export const apiSendFriendRequest = (username) =>
  request("/api/friends/request", { method: "POST", body: JSON.stringify({ username }) });
export const apiAcceptFriend = (userId) =>
  request("/api/friends/accept", { method: "POST", body: JSON.stringify({ userId }) });
export const apiRemoveFriend = (userId) =>
  request("/api/friends/remove", { method: "POST", body: JSON.stringify({ userId }) });
export const apiFriendStatus = (userId) => request(`/api/friends/status/${userId}`);

// --- Profiles ---
export const apiGetProfile = (username) => request(`/api/users/${encodeURIComponent(username)}`);
export const apiUpdateBio = (bio) =>
  request("/api/users/me", { method: "PATCH", body: JSON.stringify({ bio }) });
