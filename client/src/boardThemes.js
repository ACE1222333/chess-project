/** Selectable board color themes (square colors + highlight/hint overlays). */
export const BOARD_THEMES = {
  green: {
    name: "Green",
    light: "#EBECD0",
    dark: "#779556",
    highlight: "rgba(255, 241, 105, 0.55)", // last move / selected
    hint: "rgba(20, 20, 20, 0.22)", // legal-move dots & rings
  },
  brown: {
    name: "Brown",
    light: "#F0D9B5",
    dark: "#B58863",
    highlight: "rgba(255, 241, 105, 0.55)",
    hint: "rgba(20, 20, 20, 0.22)",
  },
  blue: {
    name: "Blue",
    light: "#DEE3E6",
    dark: "#7B96B8",
    highlight: "rgba(255, 241, 105, 0.5)",
    hint: "rgba(20, 20, 20, 0.24)",
  },
  gray: {
    name: "Gray",
    light: "#E8E8E8",
    dark: "#8A8A8A",
    highlight: "rgba(255, 241, 105, 0.5)",
    hint: "rgba(20, 20, 20, 0.24)",
  },
  coral: {
    name: "Coral",
    light: "#FFE8D6",
    dark: "#E2725B",
    highlight: "rgba(255, 241, 105, 0.55)",
    hint: "rgba(20, 20, 20, 0.24)",
  },
  purple: {
    name: "Purple",
    light: "#E8E3F5",
    dark: "#8877C4",
    highlight: "rgba(255, 241, 105, 0.5)",
    hint: "rgba(20, 20, 20, 0.24)",
  },
  ice: {
    name: "Ice",
    light: "#EAF6FB",
    dark: "#6FA8C7",
    highlight: "rgba(255, 241, 105, 0.5)",
    hint: "rgba(20, 20, 20, 0.22)",
  },
  wood: {
    name: "Wood",
    light: "#E7C9A3",
    dark: "#8B5A2B",
    highlight: "rgba(255, 241, 105, 0.55)",
    hint: "rgba(20, 20, 20, 0.26)",
  },
  forest: {
    name: "Forest",
    light: "#DCE7D2",
    dark: "#4B6B3A",
    highlight: "rgba(255, 241, 105, 0.55)",
    hint: "rgba(20, 20, 20, 0.26)",
  },
  sand: {
    name: "Sand",
    light: "#F4E4C1",
    dark: "#D9A441",
    highlight: "rgba(255, 241, 105, 0.5)",
    hint: "rgba(20, 20, 20, 0.24)",
  },
  rose: {
    name: "Rose",
    light: "#F7E1E7",
    dark: "#B5657D",
    highlight: "rgba(255, 241, 105, 0.55)",
    hint: "rgba(20, 20, 20, 0.24)",
  },
  copper: {
    name: "Copper",
    light: "#EDD9C3",
    dark: "#C97C4A",
    highlight: "rgba(255, 241, 105, 0.55)",
    hint: "rgba(20, 20, 20, 0.26)",
  },
  charcoal: {
    name: "Charcoal",
    light: "#8D8D8D",
    dark: "#3F3F3F",
    highlight: "rgba(255, 241, 105, 0.6)",
    hint: "rgba(255, 255, 255, 0.35)",
  },
  midnight: {
    name: "Midnight",
    light: "#4B535C",
    dark: "#1C2128",
    highlight: "rgba(255, 241, 105, 0.6)",
    hint: "rgba(255, 255, 255, 0.35)",
  },
  glow: {
    name: "Glow",
    light: "#3A4048",
    dark: "#20242B",
    highlight: "rgba(201, 124, 74, 0.4)", // static origin-square highlight
    hint: "rgba(201, 124, 74, 0.55)",
    // Identifies this as an event-driven theme (move/capture/check pulses,
    // glowing dots) — ChessBoard.jsx only builds that extra styling when
    // `effects` matches, so every other theme's render path (including the
    // other special theme) is completely unaffected.
    effects: "glow",
  },
  cinematic: {
    name: "Cinematic",
    light: "#181818",
    dark: "#040404",
    highlight: "rgba(255, 196, 40, 0.55)", // saturated gold — reads on video
    hint: "rgba(255, 196, 40, 0.65)",
    effects: "cinematic",
  },
};

export const DEFAULT_THEME = "green";
