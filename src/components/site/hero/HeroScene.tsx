import { useRef } from "react";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK } from "@/lib/motion";

const stations = [
  { label: "WEB", x: 62, y: 118, color: "var(--c-web)" },
  { label: "AI", x: 270, y: 78, color: "var(--primary)" },
  { label: "SOCIAL", x: 462, y: 118, color: "var(--c-ai)" },
  { label: "BOOKING", x: 62, y: 286, color: "var(--c-sec)" },
  { label: "PAYMENTS", x: 270, y: 326, color: "var(--c-learn)" },
  { label: "CRM", x: 462, y: 286, color: "var(--c-dev)" },
];

export function HeroScene() {
  const ref = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const svg = ref.current;
      if (!svg) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const q = gsap.utils.selector(svg);
        const nodes = q("[data-node]");
        const pulses = q("[data-pulse]");
        gsap.set(nodes, { scale: 0.88, transformOrigin: "50% 50%", autoAlpha: 0 });
        gsap.set(pulses, { scale: 0.5, transformOrigin: "50% 50%", autoAlpha: 0 });

        const intro = gsap.timeline({ delay: 0.25 });
        intro
          .to(nodes, {
            scale: 1,
            autoAlpha: 1,
            duration: 0.55,
            ease: "power3.out",
            stagger: { each: 0.055, ease: "power2.out" },
          })
          .to(pulses, { scale: 1, autoAlpha: 1, duration: 0.4, stagger: 0.08 }, "-=0.35");

        const loop = gsap.timeline({ repeat: -1, repeatDelay: 1.2, paused: true });
        if (pulses[0] && pulses[1]) {
          loop
            .fromTo(pulses[0], { x: -205, y: 116, scale: 0.7, autoAlpha: 1 }, { x: 0, y: 0, duration: 0.55, ease: "power2.inOut" })
            .fromTo(pulses[1], { x: 0, y: 0, scale: 0.7, autoAlpha: 1 }, { x: 198, y: -40, duration: 0.5, ease: "power2.inOut" }, "-=0.1")
            .to(pulses, { scale: 1.45, autoAlpha: 0, duration: 0.28, stagger: 0.04 }, "-=0.05")
            .set(pulses, { scale: 0.5, x: 0, y: 0, autoAlpha: 0 });
        }

        const st = ScrollTrigger.create({
          trigger: svg,
          onToggle: (self) => {
            if (intro.isActive()) return;
            if (self.isActive) loop.play();
            else loop.pause();
          },
        });

        mm.add("(hover: hover) and (pointer: fine)", () => {
          const center = svg.querySelector("[data-center]");
          if (!center) return;
          const x = gsap.quickTo(center, "x", { duration: 0.3, ease: "power3.out" });
          const y = gsap.quickTo(center, "y", { duration: 0.3, ease: "power3.out" });
          const move = (event: PointerEvent) => {
            const rect = svg.getBoundingClientRect();
            x(((event.clientX - rect.left) / rect.width - 0.5) * 10);
            y(((event.clientY - rect.top) / rect.height - 0.5) * 8);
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

        return () => {
          st.kill();
          intro.kill();
          loop.kill();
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
      aria-label="A connected business system linking a website, AI agent, social channels, booking, payments and CRM"
      className="h-auto w-full"
    >
      <rect x="12" y="12" width="576" height="416" rx="18" fill="var(--card)" stroke="var(--input)" strokeWidth="2" />
      <path d="M12 54H588" stroke="var(--input)" strokeWidth="2" />
      <circle cx="34" cy="34" r="5" fill="var(--c-sec)" />
      <circle cx="52" cy="34" r="5" fill="var(--c-web)" />
      <circle cx="70" cy="34" r="5" fill="var(--primary)" />
      <text x="92" y="39" fontFamily="var(--font-mono)" fontSize="11" fill="var(--muted-foreground)">
        connected-system.live
      </text>

      <g fill="none" stroke="var(--input)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M132 118H210L270 78L330 118H392L462 118" />
        <path d="M132 286H210L270 326H392L462 286" />
        <path d="M270 78V326" stroke="var(--primary)" strokeDasharray="5 8" />
        <path d="M62 118V286M462 118V286" />
      </g>

      <g data-center>
        <rect x="210" y="164" width="180" height="112" rx="12" fill="var(--background)" stroke="var(--primary)" strokeWidth="2" />
        <circle cx="244" cy="198" r="13" fill="var(--primary)" />
        <path d="M238 198h12M244 192v12" stroke="var(--primary-foreground)" strokeWidth="3" strokeLinecap="round" />
        <text x="268" y="194" fontFamily="var(--font-mono)" fontSize="10" fill="var(--primary)">AI CORE</text>
        <text x="268" y="214" fontFamily="var(--font-sans)" fontSize="15" fontWeight="700" fill="var(--foreground)">Live routing</text>
        <rect x="228" y="232" width="144" height="26" rx="7" fill="var(--secondary)" />
        <circle cx="240" cy="245" r="4" fill="var(--success)" />
        <text x="252" y="249" fontFamily="var(--font-mono)" fontSize="9" fill="var(--muted-foreground)">SYSTEM CONNECTED</text>
      </g>

      {stations.map((station) => (
        <g key={station.label} data-node>
          <rect x={station.x - 54} y={station.y - 34} width="108" height="68" rx="10" fill="var(--card)" stroke={station.color} strokeWidth="2" />
          <circle cx={station.x - 36} cy={station.y - 16} r="5" fill={station.color} />
          <text x={station.x - 24} y={station.y - 11} fontFamily="var(--font-mono)" fontSize="9" fill="var(--muted-foreground)">
            {station.label}
          </text>
          <rect x={station.x - 36} y={station.y + 2} width="72" height="7" rx="3.5" fill="var(--secondary)" />
          <rect x={station.x - 36} y={station.y + 16} width="52" height="7" rx="3.5" fill="var(--secondary)" />
        </g>
      ))}

      <circle data-pulse cx="62" cy="118" r="8" fill="var(--primary)" />
      <circle data-pulse cx="270" cy="78" r="8" fill="var(--primary)" />
      <circle data-pulse cx="462" cy="118" r="8" fill="var(--primary)" />

      <text x="24" y="408" fontFamily="var(--font-mono)" fontSize="9" fill="var(--muted-foreground)">
        CUSTOMER SIGNAL
      </text>
      <path d="M128 404H188" stroke="var(--primary)" strokeWidth="3" />
      <text x="208" y="408" fontFamily="var(--font-mono)" fontSize="9" fill="var(--foreground)">
        → connected outcome
      </text>
    </svg>
  );
}
