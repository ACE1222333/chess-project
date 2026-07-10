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
  // Cosmetic-only: halves the Cinematic theme's animation playback speed for
  // recording clips. Never touches the real clock or move timing.
  const [slowMotion, setSlowMotion] = useState(
    () => localStorage.getItem("slowMotion") === "true"
  );
  // Analysis-page display toggles — default on, persisted like the above.
  const [showBestMoveArrow, setShowBestMoveArrow] = useState(
    () => localStorage.getItem("showBestMoveArrow") !== "false"
  );
  const [showMoveQualityBadges, setShowMoveQualityBadges] = useState(
    () => localStorage.getItem("showMoveQualityBadges") !== "false"
  );

  useEffect(() => {
    localStorage.setItem("boardTheme", themeKey);
  }, [themeKey]);
  useEffect(() => {
    localStorage.setItem("muted", String(muted));
  }, [muted]);
  useEffect(() => {
    localStorage.setItem("slowMotion", String(slowMotion));
  }, [slowMotion]);
  useEffect(() => {
    localStorage.setItem("showBestMoveArrow", String(showBestMoveArrow));
  }, [showBestMoveArrow]);
  useEffect(() => {
    localStorage.setItem("showMoveQualityBadges", String(showMoveQualityBadges));
  }, [showMoveQualityBadges]);

  const value = useMemo(() => {
    const theme = BOARD_THEMES[themeKey] || BOARD_THEMES[DEFAULT_THEME];
    return {
      themeKey,
      setThemeKey,
      theme,
      themes: BOARD_THEMES,
      muted,
      toggleMuted: () => setMuted((m) => !m),
      slowMotion,
      toggleSlowMotion: () => setSlowMotion((s) => !s),
      showBestMoveArrow,
      toggleBestMoveArrow: () => setShowBestMoveArrow((s) => !s),
      showMoveQualityBadges,
      toggleMoveQualityBadges: () => setShowMoveQualityBadges((s) => !s),
      // All sounds are synthesized at runtime (see sound/engine.js) — no files.
      playSound: (name) => {
        if (muted || !name) return;
        playTone(name);
      },
    };
  }, [themeKey, muted, slowMotion, showBestMoveArrow, showMoveQualityBadges]);

  return (
    <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
