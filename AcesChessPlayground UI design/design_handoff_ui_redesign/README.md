# Handoff: AcesChessPlayground UI Redesign

## Overview
A full visual redesign of AcesChessPlayground (existing repo: `ACE1222333/chess-project`, React + Vite frontend). Moves the app from a generic slate/copper dark UI (chess.com/lichess-style icon grid) to a warmer, editorial "chess club" aesthetic — serif display type, numbered index-style navigation, and a real decorative chessboard on key screens.

## About the Design Files
The `.dc.html` files in this bundle are **design references** — static HTML/CSS prototypes showing the intended look, layout, and copy. They are **not production code to copy directly**. The task is to recreate these designs inside the existing React codebase (`client/src/pages/*.jsx`, `client/src/index.css`, `client/src/components/*.jsx`), using the app's existing patterns (React Router pages, the shared `index.css` token system, `BrandMark.jsx`, `lucide-react` icons, GSAP entrance animations) rather than shipping raw HTML.

## Fidelity
**High-fidelity.** Colors, typography, spacing, and copy below are final — implement pixel-for-pixel where practical, adapting layout only for the app's real responsive breakpoints (the current `index.css` has a `max-width: 860px` mobile breakpoint and a `pointer: coarse` touch breakpoint — keep using those).

## Design Tokens

Replace the `:root` palette in `client/src/index.css` with:

- `--bg-app`: `#17140F` (was `#1C2128`)
- `--bg-panel`: `#1F1B15` (was `#252B33`)
- `--border`: `#2C2620` (was `#3A4048`)
- `--accent`: `#D89A5C` (was `#C97C4A`) — primary copper accent
- `--success` (win/online): `#7FA98B`
- `--danger` (loss/check): `#B0594F`
- `--text-primary`: `#EDE6DA`
- `--text-secondary`: `#8C8172`
- `--text-tertiary` (new, for index numbers / faint labels): `#5C5445`
- Body background: `linear-gradient(180deg, #1B1712 0%, #17140F 55%, #141110 100%)` (was a radial gradient)

Typography — add two Google Fonts, replace the current `"Segoe UI", system-ui…` stack:
- **Display/serif** — `Spectral` (weights 400/500/600/700) — used for all headings, the wordmark, stat numbers, and italic section eyebrows (e.g. "01 — Play").
- **UI/sans** — `Space Grotesk` (weights 400/500/600/700) — used for all body text, buttons, labels, table content.

Border radius: sharp, editorial — `2px`–`4px` everywhere (down from the current `10px`). Buttons use `2px`, cards use `4px`.

Shadows: minimal. Only used behind the chessboard graphic and the featured "Play Online" card (`0 6-20px 20-60px rgba(0,0,0,0.35-0.45)`).

## Screens / Views

### 1. Dashboard (`client/src/pages/Dashboard.jsx`) — file: `Dashboard.dc.html`
**Purpose:** Post-login hub; primary nav to every game mode.
**Layout:** Header (wordmark + username + log out) → hero stat row (2-col grid: welcome message + username in Spectral 52px, vs. rating number in Spectral 72px + 5-dot recent-form indicator) → "01 — Play" section: one large **featured card** (Play Online, gradient background, CTA button, embedded 8×8 decorative chessboard at 20px/cell with abstract circular "pieces") → 4 numbered index rows (Local Play, Match History, Watch Games, Friends — each `NN` + title + description + chevron, full-width, bottom-bordered) → profile banner (avatar circle, "My Profile", W–L–D record) at the very bottom.
**Components:** Form dots use `--success`/`--danger`/`--text-secondary`. Index numbers in italic Spectral, `--text-tertiary`.
**Behavior:** Rows/cards are links to their respective routes; hover state should lighten border to `--accent` (match the old `.dash-card:hover` pattern, translated to the new visual language — subtle `translateY(-2px)` + border color change is a reasonable equivalent). Keep the existing GSAP entrance stagger (`useGSAP` in the current file) — just target the new class names/elements.

### 2. Landing (`client/src/pages/Landing.jsx`) — file: `Landing.dc.html`
**Purpose:** Logged-out marketing page.
**Layout:** Nav (wordmark + "Log in") → hero (2-col: headline "Chess, sharpened." in Spectral 72px + subcopy + "Play now" CTA on the left; a larger 34px/cell decorative chessboard on the right) → "Built for the way you actually play" section with 3 numbered columns (01/02/03), vertically divided by 1px borders.
**Content:** Reuse existing copy from the current `Landing.jsx` (`FEATURES` array) — only the visual treatment changes, not the words.
**Behavior:** Keep the existing GSAP scroll/parallax treatment (`ScrollTrigger`, `SplitText`) from the current file if desired — it's compatible with the new visuals; this handoff only changes color/type/layout, not the motion system.

### 3. Login (`client/src/pages/Login.jsx`) — file: `Login.dc.html`
**Purpose:** Auth.
**Layout:** Centered narrow card (max-width 400px) on the gradient background. Wordmark above the card. Card: "Welcome back" (Spectral 26px) + subcopy, email field, password field, full-width primary button, "Create an account" link below.
**Inputs:** `background:#1F1B15; border:1px solid #3A342B; border-radius:2px; padding:11px 12px`, focus border → `--accent`.

### 4. Register (`client/src/pages/Register.jsx`) — file: `Register.dc.html`
Same shell as Login, with username/email/password fields and "Create your account" heading.

### 5. Local Play (`client/src/pages/LocalPlay.jsx`) — file: `LocalPlay.dc.html`
**Purpose:** Pass-and-play setup.
**Layout:** Back-to-dashboard link + wordmark header → 2-col: left = setup card (time control chip row: 3/10/30 min/No limit; side-select row: White/Random/Black; full-width "Start game" button); right = 36px/cell decorative chessboard.
**Behavior:** Selected chip/side button gets `--accent` background + dark text; unselected are outline-only.

### 6. Online Lobby (`client/src/pages/OnlineLobby.jsx`) — file: `OnlineLobby.dc.html`
**Purpose:** Matchmaking entry point.
**Layout:** Centered header → featured gradient card with time-control chip row + large "Find opponent" CTA → 2-col row below: "Create private game" card and "Join by code" card (text input + Join button).

### 7. Watch Games (`client/src/pages/WatchLobby.jsx`) — file: `WatchLobby.dc.html`
**Purpose:** Spectate list.
**Layout:** Header + "Live now" title with live-game count → bordered list of rows, each: `player (rating) vs player (rating)`, time control, move number, green dot + "Watch" link.

### 8. Match History (`client/src/pages/MatchHistory.jsx`) — file: `MatchHistory.dc.html`
**Purpose:** Past games list.
**Layout:** Header + title + filter chip row (All/Wins/Losses/Draws — All active by default) → table-like bordered list: column header row (Opponent / Result / Moves / Date / blank) then data rows with colored result text (`--success` win / `--danger` loss / `--text-secondary` draw) and a "Review →" link in `--accent`.

### 9. Friends (`client/src/pages/Friends.jsx`) — file: `Friends.dc.html`
**Purpose:** Social/requests.
**Layout:** Header + title → "Requests" section (bordered list, each row: name + "wants to connect" + Accept/Decline buttons) → "Your friends — N" section (bordered list, each row: online/offline dot + name + rating + Challenge button, disabled + dimmed when offline).

### 10. Profile (`client/src/pages/Profile.jsx`) — file: `Profile.dc.html`
**Purpose:** Own/other user profile.
**Layout:** Header → profile banner card (avatar circle with initial, username, "Member since", rating number) → 4-column stat strip (Games played / Wins / Losses / Draws, divided by 1px borders) → "Recent games" bordered list (same row style as Dashboard's recent-games strip).

## Out of scope (left as-is)
`OnlineGame.jsx`, `Replay.jsx`, and `Analysis.jsx` were **not** redesigned in this pass — they contain the live chessboard, clocks, move-history, and engine-analysis logic and were considered higher-risk to restyle without breaking functionality. Recommend a follow-up pass once this token/type/layout system is validated, reusing the same `--bg-app` / `--bg-panel` / `--accent` / Spectral+Space Grotesk tokens for consistency (e.g. `.game-panel`, `.gp-clock`, `.movehist-cell` in the current `index.css`).

## Assets
- Wordmark icon: reuse the existing `BrandMark.jsx` pawn SVG as-is (only recolor to `--accent` `#D89A5C`).
- Decorative chessboard: **not an image** — it's a plain 8×8 CSS grid of alternating `#E4D9C4` / `#8B6F4E` squares, with abstract circles (not real piece glyphs) marking back-rank/pawn rows in cream (`#EDE6DA`) or dark (`#2A241C`). Cheap to build as a small React component (`<DecorativeBoard cellSize={20} />`) reused across Dashboard/Landing/LocalPlay.
- Fonts: Google Fonts `Spectral` and `Space Grotesk` — add `<link>` tags to `client/index.html` or self-host via `@font-face`.

## Files in this bundle
`Dashboard.dc.html`, `Landing.dc.html`, `Login.dc.html`, `Register.dc.html`, `LocalPlay.dc.html`, `OnlineLobby.dc.html`, `WatchLobby.dc.html`, `MatchHistory.dc.html`, `Friends.dc.html`, `Profile.dc.html` — open any of these directly in a browser to see the reference design.
