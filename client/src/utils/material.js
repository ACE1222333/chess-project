/** Piece values for material advantage. */
const VALUES = { p: 1, n: 3, b: 3, r: 3, q: 9 };
const START = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const TYPES = ["q", "r", "b", "n", "p"]; // display order (high value first)

/**
 * From a FEN, compute which pieces each side has captured and the material
 * difference. Captured-by-white = black's missing pieces (and vice-versa).
 * Note: this is an approximation when promotions occur (standard for UIs).
 */
export function computeMaterial(fen) {
  const board = fen.split(" ")[0];
  const count = { w: {}, b: {} };
  for (const ch of board) {
    if (/[pnbrq]/i.test(ch)) {
      const color = ch === ch.toUpperCase() ? "w" : "b";
      const t = ch.toLowerCase();
      count[color][t] = (count[color][t] || 0) + 1;
    }
  }

  const capturedByWhite = {}; // black pieces removed from board
  const capturedByBlack = {};
  let whiteMat = 0;
  let blackMat = 0;
  for (const t of TYPES) {
    capturedByWhite[t] = Math.max(0, START[t] - (count.b[t] || 0));
    capturedByBlack[t] = Math.max(0, START[t] - (count.w[t] || 0));
    whiteMat += (count.w[t] || 0) * VALUES[t];
    blackMat += (count.b[t] || 0) * VALUES[t];
  }

  return {
    capturedByWhite, // { q, r, b, n, p }
    capturedByBlack,
    diff: whiteMat - blackMat, // >0 white ahead
    types: TYPES,
  };
}
