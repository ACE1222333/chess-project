import { Volume2, VolumeX, Clapperboard } from "lucide-react";

import { useSettings } from "../context/SettingsContext.jsx";

/** Board theme selector + sound mute toggle. Reused on every game page. */
export default function BoardControls() {
  const { themeKey, setThemeKey, themes, muted, toggleMuted, slowMotion, toggleSlowMotion } = useSettings();
  return (
    <div className="control-grid">
      <select
        className="full"
        value={themeKey}
        onChange={(e) => setThemeKey(e.target.value)}
        aria-label="Board theme"
      >
        {Object.entries(themes).map(([k, t]) => (
          <option key={k} value={k}>
            Board: {t.name}
          </option>
        ))}
      </select>
      <button className="btn-sm full icon-label" onClick={toggleMuted}>
        {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        {muted ? "Sound off" : "Sound on"}
      </button>
      {themeKey === "cinematic" && (
        <button className="btn-sm full icon-label" onClick={toggleSlowMotion}>
          <Clapperboard size={15} />
          {slowMotion ? "Slow motion: on" : "Slow motion: off"}
        </button>
      )}
    </div>
  );
}
