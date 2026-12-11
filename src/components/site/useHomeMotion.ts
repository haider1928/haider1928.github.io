import type { RefObject } from "react";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK, FINE_POINTER } from "@/lib/motion";

/**
 * Home page motion. The hero entrance is CSS (runs before hydration); this adds
 * the parts that need JS: the light that follows the pointer, magnetic buttons,
 * a skills ticker that reacts to scroll speed, and scroll-triggered reveals.
 * Everything is scoped to `scope` and reverted on unmount.
 */
export function useHomeMotion(scope: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const mm = gsap.matchMedia();

      mm.add({ ok: MOTION_OK, fine: FINE_POINTER }, (ctx) => {
        const { ok, fine } = ctx.conditions as { ok: boolean; fine: boolean };
        if (!ok) return;
        const cleanups: Array<() => void> = [];

        // 1. Skills ticker: constant drift, pushed by scroll velocity, reverses on scroll up.
        const track = root.querySelector<HTMLElement>("[data-track]");
        if (track) {
          const setX = gsap.quickSetter(track, "x", "px");
          let x = 0;
          let boost = 0;
          let active = true;
          ScrollTrigger.create({
            trigger: track,
            onToggle: (self) => (active = self.isActive),
          });
          ScrollTrigger.create({
            onUpdate: (self) => {
              boost = gsap.utils.clamp(-5, 5, self.getVelocity() / 260);
            },
          });
          const tick = (_time: number, delta: number) => {
            if (!active) return;
            boost += (0 - boost) * Math.min(1, delta / 400);
            const half = track.scrollWidth / 2;
            if (!half) return;
            x = gsap.utils.wrap(-half, 0, x - (42 + boost * 70) * (delta / 1000));
            setX(x);
          };
          gsap.ticker.add(tick);
          cleanups.push(() => gsap.ticker.remove(tick));
        }

        // 2. Section headings are uncovered from the top edge, once.
        gsap.utils.toArray<HTMLElement>("[data-heading]").forEach((el) => {
          gsap.fromTo(
            el,
            { clipPath: "inset(0 0 100% 0)", y: 18 },
            {
              clipPath: "inset(0 0 0% 0)",
              y: 0,
              duration: 0.7,
              ease: "power3.out",
              scrollTrigger: { trigger: el, start: "top 90%", once: true },
            },
          );
        });

        // 3. Service rows slide in from the left; delays shrink down the list.
        gsap.set("[data-row]", { autoAlpha: 0, x: -28 });
        ScrollTrigger.batch("[data-row]", {
          start: "top 92%",
          once: true,
          onEnter: (els) =>
            gsap.to(els, {
              autoAlpha: 1,
              x: 0,
              duration: 0.65,
              ease: "power3.out",
              stagger: { each: 0.07, ease: "power2.out" },
              overwrite: true,
            }),
        });

        // 4. Cards rise and settle; they are a different gesture from the rows.
        gsap.set("[data-card]", { autoAlpha: 0, y: 40, scale: 0.97 });
        ScrollTrigger.batch("[data-card]", {
          start: "top 90%",
          once: true,
          onEnter: (els) =>
            gsap.to(els, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.8,
              ease: "expo.out",
              stagger: { each: 0.1, ease: "power1.out" },
              overwrite: true,
            }),
        });

        // 5. Closing block grows into place as you scroll to it (scrubbed, transform only).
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

        // 6. Pointer effects: only with a real mouse.
        if (fine) {
          const hero = root.querySelector<HTMLElement>("[data-hero]");
          const glow = root.querySelector<HTMLElement>("[data-glow]");
          if (hero && glow) {
            gsap.set(glow, { x: hero.clientWidth * 0.7, y: 200 });
            const gx = gsap.quickTo(glow, "x", { duration: 1, ease: "power3.out" });
            const gy = gsap.quickTo(glow, "y", { duration: 1, ease: "power3.out" });
            const move = (e: PointerEvent) => {
              const r = hero.getBoundingClientRect();
              gx(e.clientX - r.left);
              gy(e.clientY - r.top);
            };
            hero.addEventListener("pointermove", move);
            cleanups.push(() => hero.removeEventListener("pointermove", move));
          }

          root.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
            const xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
            const yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
            const move = (e: PointerEvent) => {
              const r = el.getBoundingClientRect();
              xTo((e.clientX - (r.left + r.width / 2)) * 0.22);
              yTo((e.clientY - (r.top + r.height / 2)) * 0.3);
            };
            const leave = () => {
              xTo(0);
              yTo(0);
            };
            el.addEventListener("pointermove", move);
            el.addEventListener("pointerleave", leave);
            cleanups.push(() => {
              el.removeEventListener("pointermove", move);
              el.removeEventListener("pointerleave", leave);
            });
          });
        }

        return () => cleanups.forEach((fn) => fn());
      });
    },
    { scope },
  );
}
