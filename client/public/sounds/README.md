# Sound effects — runtime synthesized (no files)

There are **no audio files** in this project. Every game sound is generated at
runtime with the **Web Audio API** in [`src/sound/engine.js`](../../src/sound/engine.js)
using plain oscillators (sine/triangle) with short envelopes.

This guarantees the sound set is 100% original — nothing is copied or derived
from lichess, chess.com, or any sample library.

Sounds (all < 300ms): `move`, `capture`, `check`, `castle`, `game-end`, `lowtime`.

If you'd rather use sampled files instead, you can swap `playTone` in
`engine.js` for `Audio` elements and drop CC0 files here (e.g. from
freesound.org, Kenney.nl, or Mixkit).
