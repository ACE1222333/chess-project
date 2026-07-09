/**
 * Small hand-curated opening table (ECO code + name + SAN move sequence).
 * This is factual reference data, not an exhaustive database. Detection matches
 * the LONGEST sequence that is a prefix of the game's moves.
 */
export const OPENINGS = [
  { eco: "B20", name: "Sicilian Defense", moves: "e4 c5" },
  { eco: "B21", name: "Sicilian Defense: Smith-Morra Gambit", moves: "e4 c5 d4" },
  { eco: "B27", name: "Sicilian Defense: Hyperaccelerated Dragon", moves: "e4 c5 Nf3 g6" },
  { eco: "B23", name: "Sicilian Defense: Closed", moves: "e4 c5 Nc3" },
  { eco: "B50", name: "Sicilian Defense", moves: "e4 c5 Nf3 d6" },
  { eco: "B54", name: "Sicilian Defense: Open", moves: "e4 c5 Nf3 d6 d4 cxd4 Nxd4" },
  { eco: "B90", name: "Sicilian Defense: Najdorf Variation", moves: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6" },
  { eco: "B33", name: "Sicilian Defense: Sveshnikov", moves: "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5" },
  { eco: "C00", name: "French Defense", moves: "e4 e6" },
  { eco: "C02", name: "French Defense: Advance Variation", moves: "e4 e6 d4 d5 e5" },
  { eco: "C10", name: "French Defense: Rubinstein", moves: "e4 e6 d4 d5 Nc3 dxe4" },
  { eco: "B10", name: "Caro-Kann Defense", moves: "e4 c6" },
  { eco: "B12", name: "Caro-Kann Defense: Advance", moves: "e4 c6 d4 d5 e5" },
  { eco: "B01", name: "Scandinavian Defense", moves: "e4 d5" },
  { eco: "B07", name: "Pirc Defense", moves: "e4 d6 d4 Nf6 Nc3 g6" },
  { eco: "B00", name: "Owen Defense", moves: "e4 b6" },
  { eco: "C20", name: "King's Pawn Game", moves: "e4 e5" },
  { eco: "C40", name: "King's Knight Opening", moves: "e4 e5 Nf3" },
  { eco: "C41", name: "Philidor Defense", moves: "e4 e5 Nf3 d6" },
  { eco: "C42", name: "Petrov's Defense", moves: "e4 e5 Nf3 Nf6" },
  { eco: "C44", name: "King's Pawn Game", moves: "e4 e5 Nf3 Nc6" },
  { eco: "C45", name: "Scotch Game", moves: "e4 e5 Nf3 Nc6 d4" },
  { eco: "C50", name: "Italian Game", moves: "e4 e5 Nf3 Nc6 Bc4" },
  { eco: "C53", name: "Italian Game: Giuoco Piano", moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3" },
  { eco: "C55", name: "Italian Game: Two Knights Defense", moves: "e4 e5 Nf3 Nc6 Bc4 Nf6" },
  { eco: "C60", name: "Ruy Lopez", moves: "e4 e5 Nf3 Nc6 Bb5" },
  { eco: "C65", name: "Ruy Lopez: Berlin Defense", moves: "e4 e5 Nf3 Nc6 Bb5 Nf6" },
  { eco: "C68", name: "Ruy Lopez: Exchange", moves: "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6" },
  { eco: "C84", name: "Ruy Lopez: Closed", moves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7" },
  { eco: "C30", name: "King's Gambit", moves: "e4 e5 f4" },
  { eco: "C23", name: "Bishop's Opening", moves: "e4 e5 Bc4" },
  { eco: "D00", name: "Queen's Pawn Game", moves: "d4 d5" },
  { eco: "D06", name: "Queen's Gambit", moves: "d4 d5 c4" },
  { eco: "D20", name: "Queen's Gambit Accepted", moves: "d4 d5 c4 dxc4" },
  { eco: "D30", name: "Queen's Gambit Declined", moves: "d4 d5 c4 e6" },
  { eco: "D10", name: "Slav Defense", moves: "d4 d5 c4 c6" },
  { eco: "D70", name: "Neo-Grünfeld Defense", moves: "d4 Nf6 c4 g6 g3 d5" },
  { eco: "D80", name: "Grünfeld Defense", moves: "d4 Nf6 c4 g6 Nc3 d5" },
  { eco: "E60", name: "King's Indian Defense", moves: "d4 Nf6 c4 g6 Nc3 Bg7" },
  { eco: "E20", name: "Nimzo-Indian Defense", moves: "d4 Nf6 c4 e6 Nc3 Bb4" },
  { eco: "E12", name: "Queen's Indian Defense", moves: "d4 Nf6 c4 e6 Nf3 b6" },
  { eco: "A45", name: "Indian Defense", moves: "d4 Nf6" },
  { eco: "A40", name: "Queen's Pawn Game", moves: "d4" },
  { eco: "A10", name: "English Opening", moves: "c4" },
  { eco: "A04", name: "Réti Opening", moves: "Nf3" },
  { eco: "A80", name: "Dutch Defense", moves: "d4 f5" },
];

// Pre-split & sort by descending length so the longest match wins.
const TABLE = OPENINGS.map((o) => ({ ...o, seq: o.moves.split(" ") })).sort(
  (a, b) => b.seq.length - a.seq.length
);

/**
 * Detect the opening from a list of SAN moves.
 * @param {string[]} sans - game moves in SAN
 * @returns {{eco, name}|null}
 */
export function detectOpening(sans) {
  for (const o of TABLE) {
    if (o.seq.length > sans.length) continue;
    let match = true;
    for (let i = 0; i < o.seq.length; i++) {
      if (sans[i] !== o.seq[i]) {
        match = false;
        break;
      }
    }
    if (match) return { eco: o.eco, name: o.name };
  }
  return null;
}
