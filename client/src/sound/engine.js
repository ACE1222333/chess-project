/**
 * Runtime sound synthesis via the Web Audio API.
 *
 * There are NO audio files — every sound is generated from oscillators here, so
 * nothing is copied from lichess, chess.com, or anywhere else. The palette aims
 * for lichess's clean, minimal, synth feel (soft sine "thock"s, light pings)
 * rather than realistic wooden clacks.
 *
 * All sounds are short (< 300ms) and cost nothing on disk.
 */

let ctx = null;
let master = null;

function ensure() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

// Browsers require a user gesture before audio can start. Resume the context on
// the first interaction so opponent-triggered sounds (no gesture) work later.
if (typeof window !== "undefined") {
  const kick = () => {
    ensure();
    window.removeEventListener("pointerdown", kick);
    window.removeEventListener("keydown", kick);
  };
  window.addEventListener("pointerdown", kick);
  window.addEventListener("keydown", kick);
}

/** One oscillator "blip" with an attack/exponential-decay envelope. */
function blip(start, { type = "sine", f0, f1, dur, peak = 0.2, attack = 0.004, filter }) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, start);
  if (f1 && f1 !== f0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), start + dur);
  }
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  if (filter) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = filter;
    osc.connect(lp);
    lp.connect(g);
  } else {
    osc.connect(g);
  }
  g.connect(master);
  osc.start(start);
  osc.stop(start + dur + 0.03);
}

const SOUNDS = {
  // soft, muted downward "thock" — low-key, unobtrusive
  move: (t) => blip(t, { type: "sine", f0: 260, f1: 150, dur: 0.085, peak: 0.18, filter: 1300 }),

  // slightly sharper/more percussive so it's distinguishable, still clean
  capture: (t) => {
    blip(t, { type: "triangle", f0: 340, f1: 190, dur: 0.09, peak: 0.22, attack: 0.001, filter: 2400 });
    blip(t, { type: "sine", f0: 150, f1: 110, dur: 0.06, peak: 0.12 });
  },

  // subtle two-note ping, distinct in pitch, not jarring (B5 -> E6)
  check: (t) => {
    blip(t, { type: "sine", f0: 987.77, dur: 0.1, peak: 0.14 });
    blip(t + 0.085, { type: "sine", f0: 1318.51, dur: 0.14, peak: 0.14 });
  },

  // like move but fuller/marginally longer (two pieces move)
  castle: (t) => {
    blip(t, { type: "sine", f0: 250, f1: 160, dur: 0.12, peak: 0.17, filter: 1300 });
    blip(t, { type: "sine", f0: 175, f1: 125, dur: 0.14, peak: 0.1 });
  },

  // short resolving major arpeggio (C5-E5-G5) — melodic finality
  "game-end": (t) =>
    [523.25, 659.25, 783.99].forEach((f, i) =>
      blip(t + i * 0.11, { type: "sine", f0: f, dur: 0.18, peak: 0.16, attack: 0.005 })
    ),

  // soft high tick for low-time warning
  lowtime: (t) => blip(t, { type: "sine", f0: 880, dur: 0.045, peak: 0.12 }),

  // "move" reversed and softened — a piece sliding back, for undo/stepping back
  undo: (t) => blip(t, { type: "sine", f0: 170, f1: 260, dur: 0.07, peak: 0.14, filter: 1300 }),
};

/** Play a named sound. No-op if Web Audio is unavailable. */
export function playTone(name) {
  const c = ensure();
  if (!c || !SOUNDS[name]) return;
  SOUNDS[name](c.currentTime + 0.001);
}
