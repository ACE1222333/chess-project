import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

// Registered once, at import time. Every marketing component imports gsap
// (and useGSAP) from here (not "gsap"/"@gsap/react" directly) so the plugins
// are guaranteed to be ready.
gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

export { gsap, ScrollTrigger, SplitText, useGSAP };
