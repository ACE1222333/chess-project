import { useSettings } from "../context/SettingsContext.jsx";

/** Board theme selector + sound mute toggle. Reused on every game page. */
export default function BoardControls() {
  const { themeKey, setThemeKey, themes, muted, toggleMuted } = useSettings();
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
      <button className="btn-sm full" onClick={toggleMuted}>
        {muted ? "🔇 Sound off" : "🔊 Sound on"}
      </button>
    </div>
  );
}
