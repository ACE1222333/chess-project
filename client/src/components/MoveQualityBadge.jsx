import { IconStar, IconCheck, IconExclamationCircle, IconAlertTriangle, IconAlertTriangleFilled } from "@tabler/icons-react";

/**
 * Icon + colored background per move-quality tier, for the on-board corner
 * badge (chess.com-style). Colors are pulled from the existing token system
 * (`--accent` / `--success` / `--danger`, blended down for the softer tiers)
 * rather than introducing new arbitrary hues; icon shape carries the meaning
 * so it never relies on color alone.
 */
const BADGE_META = {
  Brilliant: { bg: "var(--accent)", fg: "#1B1712", Icon: IconStar },
  Best: { bg: "var(--success)", fg: "#1B1712", Icon: IconCheck },
  Good: { bg: "color-mix(in srgb, var(--success) 55%, var(--bg-panel))", fg: "#1B1712", Icon: IconCheck },
  Inaccuracy: { bg: "color-mix(in srgb, var(--accent) 55%, var(--bg-panel))", fg: "#1B1712", Icon: IconExclamationCircle },
  Mistake: { bg: "var(--danger)", fg: "var(--text-primary)", Icon: IconAlertTriangle },
  Blunder: { bg: "color-mix(in srgb, var(--danger) 70%, black)", fg: "var(--text-primary)", Icon: IconAlertTriangleFilled },
};

const SIZE = 20;

/** Small corner badge for the square a move landed on — one at a time, never stacked. */
export default function MoveQualityBadge({ tag }) {
  const meta = BADGE_META[tag];
  if (!meta) return null;
  const { Icon } = meta;
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        top: -3,
        right: -3,
        width: SIZE,
        height: SIZE,
        borderRadius: "50%",
        background: meta.bg,
        color: meta.fg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: "1.5px solid var(--bg-app)",
        boxShadow: "0 1px 4px rgba(0, 0, 0, 0.55)",
        pointerEvents: "none",
        zIndex: 6,
      }}
    >
      <Icon size={13} stroke={2.6} />
    </div>
  );
}
