const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "2h ago" / "yesterday" / "3 days ago" / "2 weeks ago" style relative time. */
export function formatRelativeTime(dateInput) {
  if (!dateInput) return "—";
  const then = new Date(dateInput).getTime();
  if (Number.isNaN(then)) return "—";
  const diff = Date.now() - then;

  if (diff < MINUTE) return "just now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`;
  if (diff < 2 * DAY) return "yesterday";
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)} days ago`;
  if (diff < 14 * DAY) return "1 week ago";
  if (diff < 30 * DAY) return `${Math.floor(diff / (7 * DAY))} weeks ago`;
  return new Date(then).toLocaleDateString();
}

/** "Member since Mar 2025" style label. */
export function formatMemberSince(dateInput) {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return `Member since ${d.toLocaleDateString(undefined, { month: "short", year: "numeric" })}`;
}
