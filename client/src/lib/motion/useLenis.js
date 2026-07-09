import { useEffect } from "react";
import Lenis from "lenis";

import { gsap, ScrollTrigger } from "./gsapConfig.js";

/**
 * Smooth-scroll, scoped to whichever component mounts this hook (the
 * marketing layout only — app/gameplay pages never call this and keep
 * native scroll). Drives Lenis's frame loop from gsap.ticker (rather than its
 * own requestAnimationFrame) so it and ScrollTrigger never fight over frame
 * timing, and tells ScrollTrigger to recompute on every Lenis scroll event —
 * the standard Lenis+GSAP integration pattern.
 *
 * Pass `enabled = false` (e.g. under prefers-reduced-motion) to skip creating
 * Lenis entirely and fall back to plain native scroll.
 */
export function useLenis(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;

    const lenis = new Lenis({ autoRaf: false });
    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [enabled]);
}
