import { useEffect, useRef } from "react";

import { gsap } from "../../lib/motion/gsapConfig.js";

/**
 * Trailing dot + ring cursor for marketing pages only. Grows/fills on any
 * [data-cursor-hover] element. Purely transform (x/y/scale) + opacity, so it
 * never triggers layout. CSS hides it entirely on touch devices.
 */
export default function CustomCursor() {
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const fillRef = useRef(null);

  useEffect(() => {
    const dot = dotRef.current;
    const ring = ringRef.current;
    const fill = fillRef.current;
    if (!dot || !ring || !fill) return undefined;

    const moveDotX = gsap.quickTo(dot, "x", { duration: 0.1, ease: "power3" });
    const moveDotY = gsap.quickTo(dot, "y", { duration: 0.1, ease: "power3" });
    const moveRingX = gsap.quickTo(ring, "x", { duration: 0.35, ease: "power3" });
    const moveRingY = gsap.quickTo(ring, "y", { duration: 0.35, ease: "power3" });
    const scaleRing = gsap.quickTo(ring, "scale", { duration: 0.3, ease: "power2.out" });
    const fadeFill = gsap.quickTo(fill, "opacity", { duration: 0.3 });

    const onMove = (e) => {
      moveDotX(e.clientX);
      moveDotY(e.clientY);
      moveRingX(e.clientX);
      moveRingY(e.clientY);
    };
    const onOver = (e) => {
      if (e.target.closest?.("[data-cursor-hover]")) {
        scaleRing(1.8);
        fadeFill(1);
      }
    };
    const onOut = (e) => {
      if (e.target.closest?.("[data-cursor-hover]")) {
        scaleRing(1);
        fadeFill(0);
      }
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseover", onOver);
    window.addEventListener("mouseout", onOut);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseover", onOver);
      window.removeEventListener("mouseout", onOut);
    };
  }, []);

  return (
    <>
      <div ref={ringRef} className="custom-cursor-ring" aria-hidden="true">
        <div ref={fillRef} className="custom-cursor-ring-fill" />
      </div>
      <div ref={dotRef} className="custom-cursor-dot" aria-hidden="true" />
    </>
  );
}
