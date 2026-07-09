/**
 * Thin UCI client for Stockfish running in a Web Worker.
 *
 * Uses the single-threaded "lite" build (public/stockfish/), which needs no
 * cross-origin isolation. Analysis runs entirely in the browser, so there's no
 * server cost. Evaluations are serialized (one `go` at a time) via a queue.
 */
const ENGINE_URL = "/stockfish/stockfish-18-lite-single.js";

export function createEngine() {
  const worker = new Worker(ENGINE_URL);
  let listeners = [];
  worker.onmessage = (e) => {
    const line = typeof e.data === "string" ? e.data : e.data?.data ?? "";
    for (const fn of listeners) fn(line);
  };
  const onLine = (fn) => {
    listeners.push(fn);
    return () => {
      listeners = listeners.filter((l) => l !== fn);
    };
  };
  const send = (cmd) => worker.postMessage(cmd);

  function waitFor(pred, timeout = 20000) {
    return new Promise((resolve, reject) => {
      const off = onLine((line) => {
        if (pred(line)) {
          clearTimeout(timer);
          off();
          resolve(line);
        }
      });
      const timer = setTimeout(() => {
        off();
        reject(new Error("engine timeout"));
      }, timeout);
    });
  }

  async function init() {
    send("uci");
    await waitFor((l) => l.startsWith("uciok"));
    send("isready");
    await waitFor((l) => l.startsWith("readyok"));
  }

  // Serialize evaluations so only one search runs at a time.
  let chain = Promise.resolve();

  function evaluate(fen, depth = 12) {
    const run = () =>
      new Promise((resolve, reject) => {
        let score = { cp: 0 };
        let pv = null;
        const off = onLine((line) => {
          if (line.startsWith("info") && line.includes(" pv ")) {
            const m = /score (cp|mate) (-?\d+)/.exec(line);
            if (m) score = m[1] === "cp" ? { cp: +m[2] } : { mate: +m[2] };
            const p = / pv (.+)$/.exec(line);
            if (p) pv = p[1].trim().split(/\s+/);
          } else if (line.startsWith("bestmove")) {
            clearTimeout(timer);
            off();
            const bm = line.split(/\s+/)[1];
            resolve({
              score, // from side-to-move's perspective
              bestMove: bm && bm !== "(none)" ? bm : null,
              pv,
            });
          }
        });
        const timer = setTimeout(() => {
          off();
          reject(new Error("evaluate timeout"));
        }, 25000);
        send("position fen " + fen);
        send("go depth " + depth);
      });
    // Queue behind any in-flight evaluation.
    const result = chain.then(run, run);
    chain = result.catch(() => {});
    return result;
  }

  function destroy() {
    try {
      send("quit");
      worker.terminate();
    } catch {
      /* ignore */
    }
    listeners = [];
  }

  return { init, evaluate, destroy, send };
}
