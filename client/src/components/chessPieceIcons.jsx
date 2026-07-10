/**
 * Minimal, hand-drawn (not copied from any existing piece set) chess piece
 * silhouettes, in the same flat/geometric style as BrandMark's pawn. Used by
 * DecorativeBoard to render a real starting position instead of plain dots.
 * Every icon shares a 24x24 viewBox and a matching base plinth so they sit
 * flush at any size.
 */
const BASE = <rect x="4.5" y="18.5" width="15" height="2.6" rx="1.3" />;

const ICONS = {
  p: (
    <>
      <circle cx="12" cy="6.5" r="3.2" />
      <path d="M9.2 10.4c-.5 1.7-1.6 3-2.4 4.6-.5 1-.8 2-.8 3h12c0-1-.3-2-.8-3-.8-1.6-1.9-2.9-2.4-4.6-1.7.9-3.9.9-5.6 0z" />
      {BASE}
    </>
  ),
  r: (
    <>
      <path d="M6 3.5h2.6v2.3H6zM10.7 3.5h2.6v2.3h-2.6zM15.4 3.5H18v2.3h-2.6z" />
      <path d="M6 5.8h12v2.4l-1.5 7.3h-9L6 8.2z" />
      {BASE}
    </>
  ),
  n: (
    <>
      <path d="M15.8 3.6c-2.9-.7-5.6.4-7 2.6-1 1.6-1.1 3-.4 4.3.5.8 1.4 1.2 1.2 2-.1.7-1 .9-1.8 1.3-1.1.6-1.8 1.5-2 2.7l-.2 1.2h11.8l-.2-1.4c-.2-1.8-.7-3.5-2-4.7-.9-.8-1-1.4-.4-2.3.9-1.5 1.5-3.1.8-4.7-.4-.7-.9-1-1.8-1z" />
      {BASE}
    </>
  ),
  b: (
    <>
      <circle cx="12" cy="3.6" r="1.15" />
      <path d="M12 5.4c-2.4 1.5-3.5 3.8-3.1 6.2.2 1.3.9 2.3.9 3.2 0 .7-.3 1.1-.9 1.6-.8.6-1.2 1.3-1.2 2.1v.9h8.6v-.9c0-.8-.4-1.5-1.2-2.1-.6-.5-.9-.9-.9-1.6 0-.9.7-1.9.9-3.2.4-2.4-.7-4.7-3.1-6.2z" />
      <path d="M10.6 8.6h2.8v1.3h-2.8z" />
      {BASE}
    </>
  ),
  q: (
    <>
      <circle cx="5.2" cy="4.6" r="1.05" />
      <circle cx="9.4" cy="3.4" r="1.05" />
      <circle cx="12" cy="2.4" r="1.05" />
      <circle cx="14.6" cy="3.4" r="1.05" />
      <circle cx="18.8" cy="4.6" r="1.05" />
      <path d="M5.2 5.9l4.2-.9.4 1.6 2.2-2.5 2.2 2.5.4-1.6 4.2.9-1 8.9h-11.6z" />
      {BASE}
    </>
  ),
  k: (
    <>
      <path d="M11.25 1.8h1.5v1.5h1.5v1.5h-1.5v1.5h-1.5V4.8h-1.5V3.3h1.5z" />
      <path d="M6 8.2c0-1.5.6-2.7 1.7-3.5L12 8.1l4.3-3.4C17.4 5.5 18 6.7 18 8.2l-1 8.3H7z" />
      {BASE}
    </>
  ),
};

/** A single decorative piece glyph. `type` is a FEN piece letter (p/r/n/b/q/k), case-insensitive. */
export default function ChessPieceIcon({ type, size, color }) {
  const icon = ICONS[String(type).toLowerCase()];
  if (!icon) return null;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill={color} aria-hidden="true">
      {icon}
    </svg>
  );
}
