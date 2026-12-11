import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export { gsap, ScrollTrigger, useGSAP };

/** Motion is only added when the visitor has not asked for less. */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
/** Pointer effects (magnetic buttons, light follow) need a real mouse. */
export const FINE_POINTER = "(hover: hover) and (pointer: fine)";
