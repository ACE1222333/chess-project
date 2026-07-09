import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { getSocket } from "../socket.js";

/**
 * App-wide listener for direct challenges. Shows an incoming-challenge prompt
 * and navigates both players into the game when accepted. Mounted once for
 * logged-in users.
 */
export default function ChallengeManager() {
  const navigate = useNavigate();
  const [incoming, setIncoming] = useState(null); // { challengeId, fromUsername, timeControl }
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const socket = getSocket();
    const flash = (msg) => {
      setToast(msg);
      setTimeout(() => setToast(null), 2500);
    };

    const onIncoming = (c) => setIncoming(c);
    const onAccepted = ({ code }) => {
      setIncoming(null);
      navigate(`/play/online/${code}`);
    };
    const onDeclined = ({ by }) => flash(`${by} declined your challenge.`);
    const onError = ({ error }) => flash(error);
    const onSent = ({ toId }) => flash(`Challenge sent to #${toId}…`);

    socket.on("challenge:incoming", onIncoming);
    socket.on("challenge:accepted", onAccepted);
    socket.on("challenge:declined", onDeclined);
    socket.on("challenge:error", onError);
    socket.on("challenge:sent", onSent);
    return () => {
      socket.off("challenge:incoming", onIncoming);
      socket.off("challenge:accepted", onAccepted);
      socket.off("challenge:declined", onDeclined);
      socket.off("challenge:error", onError);
      socket.off("challenge:sent", onSent);
    };
  }, [navigate]);

  function respond(accept) {
    getSocket().emit(accept ? "challenge:accept" : "challenge:decline", {
      challengeId: incoming.challengeId,
    });
    if (!accept) setIncoming(null);
    // on accept we wait for challenge:accepted -> navigate
  }

  return (
    <>
      {incoming && (
        <div className="modal-overlay">
          <div className="card center" style={{ maxWidth: 320 }}>
            <p style={{ marginTop: 0 }}>
              <strong>{incoming.fromUsername}</strong> challenges you
              <br />
              <span className="muted">({incoming.timeControl})</span>
            </p>
            <div className="control-grid" style={{ justifyContent: "center" }}>
              <button className="btn-primary" onClick={() => respond(true)}>Accept</button>
              <button onClick={() => respond(false)}>Decline</button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="floating-toast">{toast}</div>
      )}
    </>
  );
}
