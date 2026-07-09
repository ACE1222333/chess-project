import { useReducedMotion } from "../../lib/motion/useReducedMotion.js";
import { useLenis } from "../../lib/motion/useLenis.js";
import CustomCursor from "./CustomCursor.jsx";
import "./marketing.css";

/**
 * Isolation boundary for the "motion site" treatment. Only marketing pages
 * (Landing, About, Features — see App.jsx) render inside this; gameplay
 * routes are sibling trees and never mount it, so Lenis's scroll hijacking
 * and the custom cursor can never leak into the app.
 *
 * Under prefers-reduced-motion, Lenis and the cursor are not instantiated at
 * all (not just visually hidden) and the page falls back to plain native
 * scroll + the system cursor.
 */
export default function MarketingLayout({ children }) {
  const reducedMotion = useReducedMotion();
  useLenis(!reducedMotion);

  return (
    <div className="marketing-scope" data-reduced-motion={reducedMotion ? "true" : undefined}>
      {!reducedMotion && <CustomCursor />}
      {children}
    </div>
  );
}
