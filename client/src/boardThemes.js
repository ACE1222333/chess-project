/** Selectable board color themes (square colors + highlight/hint overlays). */
export const BOARD_THEMES = {
  green: {
    name: "Green (chess.com)",
    light: "#EBECD0",
    dark: "#779556",
    highlight: "rgba(255, 241, 105, 0.55)", // last move / selected
    hint: "rgba(20, 20, 20, 0.22)", // legal-move dots & rings
  },
  brown: {
    name: "Brown (lichess)",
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
};

export const DEFAULT_THEME = "green";
