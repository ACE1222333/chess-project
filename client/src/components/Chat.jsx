import { useEffect, useRef, useState } from "react";

import { getSocket } from "../socket.js";

/**
 * In-game chat. Messages are scoped to the game room on the server, so only the
 * two players (and spectators) see them. History is session-only (in memory).
 */
export default function Chat({ code }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const logRef = useRef(null);

  useEffect(() => {
    const socket = getSocket();
    const onMsg = (m) => setMessages((prev) => [...prev, m]);
    const onHistory = (list) => setMessages(list || []);
    socket.on("game:chat", onMsg);
    socket.on("game:chat-history", onHistory);
    return () => {
      socket.off("game:chat", onMsg);
      socket.off("game:chat-history", onHistory);
    };
  }, []);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages]);

  function send(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    getSocket().emit("game:chat", { code, text: t });
    setText("");
  }

  return (
    <div className="panel-card">
      <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Chat</div>
      <div className="chat">
        <div className="chat-log" ref={logRef}>
          {messages.length === 0 && <span className="muted">No messages yet.</span>}
          {messages.map((m, i) => (
            <div key={i} className="chat-msg">
              <span className="who">{m.username}:</span>
              {m.text}
            </div>
          ))}
        </div>
        <form className="chat-form" onSubmit={send}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message…"
            maxLength={500}
          />
          <button className="btn-sm" type="submit">Send</button>
        </form>
      </div>
    </div>
  );
}
