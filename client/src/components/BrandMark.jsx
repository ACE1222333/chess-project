/**
 * A simple pawn silhouette, used everywhere the wordmark appears (landing
 * page, login/register, dashboard header). A plain SVG rather than the ♟
 * glyph so it renders identically across every OS/browser font, instead of
 * however that platform's emoji set happens to draw a chess pawn.
 */
export default function BrandMark({ size = 18, className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="6.5" r="3.2" />
      <path d="M9.2 10.4c-.5 1.7-1.6 3-2.4 4.6-.5 1-.8 2-.8 3h12c0-1-.3-2-.8-3-.8-1.6-1.9-2.9-2.4-4.6-1.7.9-3.9.9-5.6 0z" />
      <rect x="4.5" y="18.5" width="15" height="2.6" rx="1.3" />
    </svg>
  );
}
