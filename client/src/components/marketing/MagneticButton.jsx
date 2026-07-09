import { useEffect, useRef } from "react";

import { gsap } from "../../lib/motion/gsapConfig.js";
import { useReducedMotion } from "../../lib/motion/useReducedMotion.js";

const RADIUS = 80; // px around the button's center that starts the pull
const STRENGTH = 0.35; // fraction of cursor offset the button travels

/**
 * Wraps any element (button, Link, ...) with a magnetic hover pull toward the
 * cursor. Landing-page-only signature effect — skipped under reduced motion
 * and on touch devices, where a mouse-proximity effect makes no sense.
 */
export default function MagneticButton({ as: Component = "button", className = "", children, ...props }) {
  const ref = useRef(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion) return undefined;
    if (window.matchMedia("(pointer: coarse)").matches) return undefined;

    const moveX = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
    const moveY = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });

    function onMove(e) {
      const rect = el.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);
      if (dist < RADIUS) {
        moveX(dx * STRENGTH);
        moveY(dy * STRENGTH);
      } else {
        moveX(0);
        moveY(0);
      }
    }
    function onLeave() {
      moveX(0);
      moveY(0);
    }

    window.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, [reducedMotion]);

  return (
    <Component ref={ref} className={`magnetic-btn ${className}`} data-cursor-hover {...props}>
      {children}
    </Component>
  );
}
