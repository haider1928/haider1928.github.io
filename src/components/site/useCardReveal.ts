import type { RefObject } from "react";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK } from "@/lib/motion";

/** Cards still below the fold fade up as a group (60ms apart, under 400ms in total). */
export function useCardReveal(scope: RefObject<HTMLElement | null>, key: string) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const cards = gsap.utils
          .toArray<HTMLElement>("[data-reveal]", scope.current)
          .filter((el) => el.getBoundingClientRect().top > window.innerHeight);
        if (!cards.length) return;
        gsap.set(cards, { autoAlpha: 0, y: 16 });
        ScrollTrigger.batch(cards, {
          start: "top 92%",
          once: true,
          onEnter: (els) =>
            gsap.to(els, {
              autoAlpha: 1,
              y: 0,
              duration: 0.26,
              ease: "power3.out",
              stagger: { amount: Math.min(0.12, (els.length - 1) * 0.06) },
              overwrite: true,
            }),
        });
      });
    },
    { scope, dependencies: [key], revertOnUpdate: true },
  );
}
