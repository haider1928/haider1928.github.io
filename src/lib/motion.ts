import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export { gsap, ScrollTrigger, useGSAP };

/** Motion is only added when the visitor has not asked for less. */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
