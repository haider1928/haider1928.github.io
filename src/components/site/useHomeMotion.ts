import type { RefObject } from "react";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK } from "@/lib/motion";

/**
 * Home page scroll reveals. The hero entrance is CSS (runs before hydration).
 * Everything is scoped to `scope` and reverted on unmount.
 */
export function useHomeMotion(scope: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const mm = gsap.matchMedia();

      mm.add(MOTION_OK, () => {
        // 1. Section headings are uncovered from the top edge, once.
        gsap.utils.toArray<HTMLElement>("[data-heading]").forEach((el) => {
          gsap.fromTo(
            el,
            { clipPath: "inset(0 0 100% 0)", y: 18 },
            {
              clipPath: "inset(0 0 0% 0)",
              y: 0,
              duration: 0.45,
              ease: "power3.out",
              scrollTrigger: { trigger: el, start: "top 90%", once: true },
            },
          );
        });

        // 2. Service rows slide in from the left; delays shrink down the list.
        gsap.set("[data-row]", { autoAlpha: 0, x: -28 });
        ScrollTrigger.batch("[data-row]", {
          start: "top 92%",
          once: true,
          onEnter: (els) =>
            gsap.to(els, {
              autoAlpha: 1,
              x: 0,
              duration: 0.4,
              ease: "power3.out",
              stagger: { each: 0.06, ease: "power2.out" },
              overwrite: true,
            }),
        });

        // 3. Cards rise and settle; they are a different gesture from the rows.
        gsap.set("[data-card]", { autoAlpha: 0, y: 40, scale: 0.97 });
        ScrollTrigger.batch("[data-card]", {
          start: "top 90%",
          once: true,
          onEnter: (els) =>
            gsap.to(els, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.4,
              ease: "expo.out",
              stagger: { each: 0.06, ease: "power1.out" },
              overwrite: true,
            }),
        });

        // 3b. Statement words slide sideways while the band crosses the screen (scrubbed, transform only).
        gsap.utils.toArray<HTMLElement>("[data-scrub]").forEach((el) => {
          const from = Number(el.dataset["from"] ?? 0);
          const to = Number(el.dataset["to"] ?? 0);
          gsap.fromTo(
            el,
            { x: `${from}vw` },
            {
              x: `${to}vw`,
              ease: "none",
              scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true },
            },
          );
        });

        // 4. Closing block grows into place as you scroll to it (scrubbed, transform only).
        const cta = root.querySelector<HTMLElement>("[data-cta]");
        if (cta) {
          gsap.fromTo(
            cta,
            { scale: 0.92 },
            {
              scale: 1,
              ease: "none",
              scrollTrigger: { trigger: cta, start: "top 98%", end: "top 55%", scrub: 0.4 },
            },
          );
        }
      });
    },
    { scope },
  );
}
