import { createContext, useContext, useEffect, useMemo, useState } from "react";

import { BOARD_THEMES, DEFAULT_THEME } from "../boardThemes.js";
import { playTone } from "../sound/engine.js";

const SettingsContext = createContext(null);

/**
 * App-wide UI settings: board theme + sound mute, persisted to localStorage.
 * Also owns audio playback so any page can call playSound(name).
 */
export function SettingsProvider({ children }) {
  const [themeKey, setThemeKey] = useState(
    () => localStorage.getItem("boardTheme") || DEFAULT_THEME
  );
  const [muted, setMuted] = useState(
    () => localStorage.getItem("muted") === "true"
  );

  useEffect(() => {
    localStorage.setItem("boardTheme", themeKey);
  }, [themeKey]);
  useEffect(() => {
    localStorage.setItem("muted", String(muted));
  }, [muted]);

  const value = useMemo(() => {
    const theme = BOARD_THEMES[themeKey] || BOARD_THEMES[DEFAULT_THEME];
    return {
      themeKey,
      setThemeKey,
      theme,
      themes: BOARD_THEMES,
      muted,
      toggleMuted: () => setMuted((m) => !m),
      // All sounds are synthesized at runtime (see sound/engine.js) — no files.
      playSound: (name) => {
        if (muted || !name) return;
        playTone(name);
      },
    };
  }, [themeKey, muted]);

  return (
    <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
