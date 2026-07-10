import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import MarketingLayout from "../components/marketing/MarketingLayout.jsx";
import MagneticButton from "../components/marketing/MagneticButton.jsx";
import DecorativeBoard from "../components/DecorativeBoard.jsx";
import BrandMark from "../components/BrandMark.jsx";
import { gsap, SplitText, useGSAP } from "../lib/motion/gsapConfig.js";
import "../components/marketing/landing.css";

const FEATURES = [
  {
    title: "A real rated ladder",
    body: "Standard ELO, K-factor tuned for new players — every rated game moves your number.",
  },
  {
    title: "Watch it happen live",
    body: "Drop into any ongoing match as a spectator and follow the game move by move.",
  },
  {
    title: "Matched in seconds",
    body: "Queue up and get paired with an opponent near your rating — no lobbies to babysit.",
  },
];

export default function Landing() {
  const rootRef = useRef(null);
  const heroRef = useRef(null);
  const headlineRef = useRef(null);
  const boardWrapRef = useRef(null);
  const pinRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      // Full treatment for anyone without a reduced-motion preference.
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // --- Hero entrance: split headline + staggered word reveal ---
        const split = new SplitText(headlineRef.current, { type: "words" });
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        tl.from(split.words, { yPercent: 120, opacity: 0, duration: 0.9, stagger: 0.07 })
          .from(".hero-sub", { y: 24, opacity: 0, duration: 0.7 }, "-=0.5")
          .from(".hero-cta", { y: 24, opacity: 0, duration: 0.7 }, "-=0.5")
          .from(".hero-board-wrap", { y: 24, opacity: 0, duration: 0.7 }, "-=0.7");

        // --- Hero board parallax, tied directly to scroll (scrub) ---
        gsap.to(boardWrapRef.current, {
          yPercent: 30,
          ease: "none",
          scrollTrigger: {
            trigger: heroRef.current,
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });

        // --- Pinned feature reveal: scroll drives the stagger, then releases ---
        const cards = gsap.utils.toArray(".feature-card");
        gsap.timeline({
          scrollTrigger: {
            trigger: pinRef.current,
            start: "top top",
            end: "+=100%",
            scrub: true,
            pin: true,
          },
        }).from(cards, { y: 60, opacity: 0, stagger: 0.35, ease: "power2.out" });

        return () => split.revert();
      });

      // Reduced-motion: simple opacity fades, no split/stagger/parallax/pin.
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set([".hero-headline", ".hero-sub", ".hero-cta", ".hero-board-wrap", ".feature-card"], { clearProps: "all" });
        gsap.from([".hero-headline", ".hero-sub", ".hero-cta"], { opacity: 0, duration: 0.6, stagger: 0.1 });
      });

      return () => mm.revert();
    },
    { scope: rootRef }
  );

  return (
    <MarketingLayout>
      <div className="landing" ref={rootRef}>
        <nav className="landing-nav">
          <span className="landing-wordmark">
            <BrandMark size={20} /> AcesChessPlayground
          </span>
          <Link to="/login" className="landing-nav-link" data-cursor-hover>
            Log in
          </Link>
        </nav>

        <section className="hero" ref={heroRef}>
          <div className="hero-copy">
            <div className="hero-eyebrow">A modern chess club</div>
            <h1 className="hero-headline" ref={headlineRef}>
              Chess, sharpened.
            </h1>
            <p className="hero-sub">
              A fast, modern club: rated games, live spectating, and instant matchmaking —
              built for people who actually want to play.
            </p>
            <MagneticButton as={Link} to="/register" className="btn-primary hero-cta">
              Play now <ArrowRight size={14} />
            </MagneticButton>
          </div>

          <div className="hero-board-wrap" ref={boardWrapRef} aria-hidden="true">
            <DecorativeBoard cellSize={34} />
          </div>
        </section>

        <section className="feature-pin" ref={pinRef}>
          <div className="feature-pin-inner">
            <h2 className="feature-pin-title">Built for the way you actually play</h2>
            <div className="feature-columns">
              {FEATURES.map((f, i) => (
                <div className="feature-card" key={f.title}>
                  <div className="feature-num">{String(i + 1).padStart(2, "0")}</div>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </MarketingLayout>
  );
}
