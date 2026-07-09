import { useState } from "react";
import { Swords } from "lucide-react";

import { getSocket } from "../socket.js";

const TIME_CONTROLS = [
  ["1+0", "1|0"], ["3+0", "3|0"], ["3+2", "3|2"],
  ["5+0", "5|0"], ["10+0", "10|0"], ["15+10", "15|10"], ["unlimited", "No clock"],
];

/** Sends a direct challenge to a user with a chosen time control. */
export default function ChallengeButton({ userId, disabled }) {
  const [tc, setTc] = useState("5+0");
  const [sent, setSent] = useState(false);

  function challenge() {
    getSocket().emit("challenge:send", { toUserId: userId, timeControl: tc });
    setSent(true);
    setTimeout(() => setSent(false), 3000);
  }

  return (
    <div className="control-grid" style={{ alignItems: "center" }}>
      <select value={tc} onChange={(e) => setTc(e.target.value)} style={{ width: "auto" }}>
        {TIME_CONTROLS.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
      <button className="btn-primary icon-label" onClick={challenge} disabled={disabled || sent}>
        {!sent && <Swords size={15} />}
        {sent ? "Challenge sent" : "Challenge"}
      </button>
    </div>
  );
}
