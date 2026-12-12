import type { CSSProperties } from "react";

const f = (v: string): CSSProperties => ({ fill: v });
const frame: CSSProperties = { fill: "var(--card)", stroke: "var(--input)", strokeWidth: 2 };

/** A drawn stand-in for a project that has no screenshot yet. Replace with real screenshots when available. */
export function ProjectArt({ slug }: { slug: string }) {
  return (
    <svg viewBox="0 0 400 240" aria-hidden="true" focusable="false" className="h-full w-full">
      <rect width="400" height="240" style={f("var(--secondary)")} />
      {slug.includes("skill") ? (
        <>
          <text x="28" y="40" fontSize="16" fontWeight="700" style={f("var(--foreground)")}>
            Open gigs
          </text>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect x="28" y={56 + i * 54} width="344" height="44" rx="8" style={frame} />
              <rect
                x="42"
                y={68 + i * 54}
                width={120 + i * 24}
                height="8"
                rx="4"
                style={f("var(--foreground)")}
              />
              <rect
                x="42"
                y={84 + i * 54}
                width="90"
                height="6"
                rx="3"
                style={f("var(--muted-foreground)")}
              />
              <rect
                x="304"
                y={68 + i * 54}
                width="56"
                height="20"
                rx="10"
                style={f(["var(--c-dev)", "var(--c-ai)", "var(--c-web)"][i] ?? "")}
              />
            </g>
          ))}
        </>
      ) : slug.includes("hack") ? (
        <>
          <circle cx="36" cy="38" r="5" style={f("var(--c-sec)")} />
          <text x="48" y="43" fontSize="13" fontFamily="var(--font-mono)" style={f("var(--c-sec)")}>
            LIVE
          </text>
          {[300, 240, 180, 120].map((w, i) => (
            <g key={w}>
              <text
                x="28"
                y={80 + i * 36}
                fontSize="12"
                fontFamily="var(--font-mono)"
                style={f("var(--muted-foreground)")}
              >
                team-{i + 1}
              </text>
              <rect
                x="92"
                y={68 + i * 36}
                width={w * 0.92}
                height="16"
                rx="8"
                style={f(i === 0 ? "var(--primary)" : "var(--c-sec)")}
              />
            </g>
          ))}
        </>
      ) : slug.includes("voip") ? (
        <>
          <rect x="28" y="28" width="150" height="184" rx="12" style={frame} />
          {Array.from({ length: 12 }, (_, i) => (
            <circle
              key={i}
              cx={64 + (i % 3) * 42}
              cy={64 + Math.floor(i / 3) * 40}
              r="13"
              style={f("var(--secondary)")}
            />
          ))}
          <path
            d="M206 120 q 14 -60 28 0 t 28 0 t 28 0 t 28 0 t 28 0"
            fill="none"
            style={{ stroke: "var(--primary)", strokeWidth: 4, strokeLinecap: "round" }}
          />
          <rect x="226" y="160" width="130" height="36" rx="8" style={frame} />
          <text
            x="291"
            y="183"
            fontSize="13"
            fontWeight="700"
            textAnchor="middle"
            fontFamily="var(--font-mono)"
            style={f("var(--foreground)")}
          >
            ESP32
          </text>
        </>
      ) : (
        <>
          <circle
            cx="90"
            cy="100"
            r="44"
            fill="none"
            style={{ stroke: "var(--input)", strokeWidth: 12 }}
          />
          <circle
            cx="90"
            cy="100"
            r="44"
            fill="none"
            strokeDasharray="190 276"
            transform="rotate(-90 90 100)"
            style={{ stroke: "var(--c-learn)", strokeWidth: 12, strokeLinecap: "round" }}
          />
          <text
            x="90"
            y="106"
            fontSize="18"
            fontWeight="800"
            textAnchor="middle"
            style={f("var(--foreground)")}
          >
            68%
          </text>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect
                x="170"
                y={44 + i * 42}
                width="20"
                height="20"
                rx="6"
                style={f(i < 3 ? "var(--c-dev)" : "var(--input)")}
              />
              <rect
                x="202"
                y={50 + i * 42}
                width={150 - i * 18}
                height="8"
                rx="4"
                style={f("var(--foreground)")}
              />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}
