import { useRef } from "react";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK } from "@/lib/motion";

const LOGS = [
  "GET /admin → 403",
  "' OR 1=1 -- → blocked",
  "POST /login ×900 → 429",
  "GET /.env → 404",
];
const PACKET_Y = [152, 186, 220, 250];
const fill = (v: string) => ({ fill: v });

/**
 * "Ships. Holds." as a picture: a shop site assembles itself, then hostile requests
 * hit a shield and are logged. Without JS or with reduced motion it shows the finished frame.
 */
export function HeroScene() {
  const ref = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const svg = ref.current;
      if (!svg) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const q = gsap.utils.selector(svg);
        const blocks = q("[data-b]");
        const shield = q("[data-shield]");
        const packets = q("[data-p]");
        const rings = q("[data-r]");
        const logs = q("[data-l]");
        gsap.set(blocks, { y: -22, autoAlpha: 0 });
        gsap.set(shield, { scale: 0.82, autoAlpha: 0, transformOrigin: "50% 50%" });
        gsap.set([...packets, ...rings, ...logs], { autoAlpha: 0 });

        const loop = gsap.timeline({ repeat: -1, repeatDelay: 0.9, paused: true });
        packets.forEach((p, i) => {
          const t = i * 0.95;
          loop
            .set(p, { x: 0, scale: 1 }, t)
            .to(p, { autoAlpha: 1, duration: 0.12 }, t)
            .to(p, { x: -84, duration: 0.5, ease: "power2.in" }, t + 0.05)
            .to(p, { autoAlpha: 0, scale: 0.3, duration: 0.16 }, t + 0.55)
            .fromTo(
              rings[i] ?? p,
              { scale: 0.4, autoAlpha: 0.9 },
              { scale: 1.7, autoAlpha: 0, duration: 0.5, ease: "power2.out" },
              t + 0.55,
            )
            .to(logs[i] ?? p, { autoAlpha: 1, duration: 0.2 }, t + 0.6);
        });
        loop.to(logs, { autoAlpha: 0, duration: 0.3 }, packets.length * 0.95 + 0.7);

        const intro = gsap.timeline({
          delay: 0.35,
          onComplete: () => {
            if (ScrollTrigger.isInViewport(svg)) loop.play();
          },
        });
        intro
          .to(blocks, {
            y: 0,
            autoAlpha: 1,
            duration: 0.6,
            ease: "power3.out",
            stagger: { each: 0.08, ease: "power2.out" },
          })
          .to(shield, { scale: 1, autoAlpha: 1, duration: 0.6, ease: "power3.out" }, "-=0.3");

        const st = ScrollTrigger.create({
          trigger: svg,
          onToggle: (self) => {
            if (intro.isActive()) return;
            if (self.isActive) loop.play();
            else loop.pause();
          },
        });
        return () => {
          st.kill();
          intro.kill();
          loop.kill();
        };
      });
      // The shield leans a few units toward a mouse pointer.
      mm.add(`${MOTION_OK} and (hover: hover) and (pointer: fine)`, () => {
        const shield = svg.querySelector("[data-shield]");
        if (!shield) return undefined;
        const x = gsap.quickTo(shield, "x", { duration: 0.25, ease: "power3.out" });
        const y = gsap.quickTo(shield, "y", { duration: 0.25, ease: "power3.out" });
        const move = (e: PointerEvent) => {
          const r = svg.getBoundingClientRect();
          x(((e.clientX - r.left) / r.width - 0.5) * 16);
          y(((e.clientY - r.top) / r.height - 0.5) * 12);
        };
        const leave = () => {
          x(0);
          y(0);
        };
        svg.addEventListener("pointermove", move);
        svg.addEventListener("pointerleave", leave);
        return () => {
          svg.removeEventListener("pointermove", move);
          svg.removeEventListener("pointerleave", leave);
        };
      });
    },
    { scope: ref },
  );

  return (
    <svg
      ref={ref}
      viewBox="0 0 600 440"
      role="img"
      aria-label="A shop website building itself while hostile requests bounce off a shield"
      className="h-auto w-full"
    >
      <rect
        x="16"
        y="32"
        width="380"
        height="340"
        rx="14"
        style={{ fill: "var(--card)", stroke: "var(--input)", strokeWidth: 2 }}
      />
      <path d="M16 64H396" style={{ stroke: "var(--input)", strokeWidth: 2 }} />
      {[34, 48, 62].map((cx, i) => (
        <circle
          key={cx}
          cx={cx}
          cy="48"
          r="4.5"
          style={fill(["var(--c-sec)", "var(--c-web)", "var(--c-dev)"][i] ?? "")}
        />
      ))}
      <rect x="92" y="40" width="150" height="16" rx="8" style={fill("var(--secondary)")} />
      <text
        x="104"
        y="52"
        fontSize="10"
        fontFamily="var(--font-mono)"
        style={fill("var(--muted-foreground)")}
      >
        yourshop.pk
      </text>

      <g data-b>
        <rect x="36" y="80" width="340" height="18" rx="6" style={fill("var(--secondary)")} />
        <rect x="46" y="86" width="44" height="6" rx="3" style={fill("var(--foreground)")} />
        <rect x="300" y="86" width="64" height="6" rx="3" style={fill("var(--muted-foreground)")} />
      </g>
      <g data-b>
        <rect x="36" y="112" width="340" height="96" rx="10" style={fill("var(--c-ai)")} />
        <rect x="54" y="132" width="170" height="14" rx="4" style={fill("var(--background)")} />
        <rect x="54" y="152" width="120" height="14" rx="4" style={fill("var(--background)")} />
        <rect x="54" y="176" width="92" height="24" rx="12" style={fill("var(--primary)")} />
        <text
          x="100"
          y="192"
          fontSize="11"
          fontWeight="700"
          textAnchor="middle"
          style={fill("var(--primary-foreground)")}
        >
          Order now
        </text>
        <circle cx="318" cy="160" r="34" style={fill("var(--c-web)")} />
      </g>
      {[
        ["var(--c-web)", 36],
        ["var(--c-sec)", 150],
        ["var(--c-learn)", 264],
      ].map(([c, x]) => (
        <g data-b key={String(x)}>
          <rect
            x={Number(x)}
            y="224"
            width="112"
            height="132"
            rx="10"
            style={{ fill: "var(--background)", stroke: "var(--input)", strokeWidth: 2 }}
          />
          <rect x={Number(x) + 8} y="232" width="96" height="70" rx="6" style={fill(String(c))} />
          <rect
            x={Number(x) + 8}
            y="312"
            width="70"
            height="8"
            rx="4"
            style={fill("var(--foreground)")}
          />
          <rect
            x={Number(x) + 8}
            y="328"
            width="44"
            height="8"
            rx="4"
            style={fill("var(--muted-foreground)")}
          />
        </g>
      ))}

      <g data-shield>
        <path
          d="M457 145 L497 160 V205 C497 235 480 255 457 267 C434 255 417 235 417 205 V160 Z"
          style={{
            fill: "color-mix(in oklch, var(--primary) 16%, var(--background))",
            stroke: "var(--primary)",
            strokeWidth: 3,
            strokeLinejoin: "round",
          }}
        />
        <path
          d="M439 206 l13 13 l26 -30"
          fill="none"
          style={{
            stroke: "var(--primary)",
            strokeWidth: 5,
            strokeLinecap: "round",
            strokeLinejoin: "round",
          }}
        />
      </g>

      {PACKET_Y.map((y, i) => (
        <g key={y}>
          <circle
            data-r
            cx="500"
            cy={y + 5}
            r="16"
            fill="none"
            style={{ stroke: "var(--c-sec)", strokeWidth: 2 }}
          />
          <rect data-p x="586" y={y} width="14" height="10" rx="3" style={fill("var(--c-sec)")} />
          <text
            data-l
            x="436"
            y={316 + i * 22}
            fontSize="11"
            fontFamily="var(--font-mono)"
            style={fill("var(--muted-foreground)")}
          >
            {LOGS[i]}
          </text>
        </g>
      ))}
      <text
        x="436"
        y="298"
        fontSize="10"
        fontFamily="var(--font-mono)"
        style={fill("var(--primary)")}
      >
        firewall.log
      </text>
    </svg>
  );
}
