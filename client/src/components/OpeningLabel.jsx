import { useMemo } from "react";

import { detectOpening } from "../analysis/openings.js";

/**
 * Compact live opening/variation label (chess.com-style), shown above the move
 * list. Reads only the SAN move list, so it works in every board mode (local,
 * multiplayer, vs-engine). Lookup is a local table — no network, no latency.
 *
 * detectOpening() returns the LONGEST matching prefix, so it progressively
 * refines to the most specific line and keeps showing the last matched name
 * once play leaves book (the earlier moves are still a prefix). An empty move
 * list matches nothing → neutral placeholder.
 */
export default function OpeningLabel({ history }) {
  const match = useMemo(() => detectOpening(history || []), [history]);
  return (
    <div className="opening-label">
      {match ? (
        <>
          <span className="opening-name">{match.name}</span>{" "}
          <span className="opening-eco">{match.eco}</span>
        </>
      ) : (
        <span className="muted">Opening: —</span>
      )}
    </div>
  );
}
