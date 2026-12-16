import type { ReactNode } from "react";

type SymbolName =
  | "person"
  | "site"
  | "database"
  | "shield"
  | "scope"
  | "report"
  | "headline"
  | "poster"
  | "coin"
  | "chart"
  | "bell"
  | "book"
  | "cards"
  | "quiz"
  | "audio"
  | "captions"
  | "calendar"
  | "plan"
  | "lesson"
  | "prompt"
  | "assistant"
  | "workspace"
  | "chat"
  | "translate";

type NodeData = { label: string; symbol: SymbolName };
type DiagramData = { label: string; subtitle: string; nodes: [NodeData, NodeData, NodeData] };

const diagrams: Record<string, DiagramData> = {
  "haider1928.github.io": {
    label: "SITE / PLATFORM",
    subtitle: "A portfolio connected to live content",
    nodes: [
      { label: "Visitor", symbol: "person" },
      { label: "Cloudflare site", symbol: "site" },
      { label: "Supabase content", symbol: "database" },
    ],
  },
  "AI-BUG-HUNTER": {
    label: "SECURITY RESEARCH",
    subtitle: "A high-level view of authorized assessment",
    nodes: [
      { label: "Defined scope", symbol: "scope" },
      { label: "Careful review", symbol: "shield" },
      { label: "Findings", symbol: "report" },
    ],
  },
  "Sargoshi-Whisper": {
    label: "DEFENSIVE STUDY",
    subtitle: "Research material, examined safely",
    nodes: [
      { label: "Research sample", symbol: "report" },
      { label: "Lab analysis", symbol: "scope" },
      { label: "Protection notes", symbol: "shield" },
    ],
  },
  InstaPoster: {
    label: "CONTENT / DESIGN",
    subtitle: "Two source ideas become a shareable graphic",
    nodes: [
      { label: "Headline + quote", symbol: "headline" },
      { label: "Composition", symbol: "poster" },
      { label: "Ready-to-share", symbol: "report" },
    ],
  },
  CryptoTelegramBot: {
    label: "MARKET / TELEGRAM",
    subtitle: "Market information, delivered in chat",
    nodes: [
      { label: "Price request", symbol: "chat" },
      { label: "Market data", symbol: "chart" },
      { label: "Price + alert", symbol: "bell" },
    ],
  },
  Ustaad: {
    label: "STUDY / DISCORD",
    subtitle: "Textbook material arranged for practice",
    nodes: [
      { label: "Textbook PDF", symbol: "book" },
      { label: "Study set", symbol: "cards" },
      { label: "Quiz session", symbol: "quiz" },
    ],
  },
  BookdioWeb: {
    label: "PDF / AUDIO",
    subtitle: "A document becomes listenable and readable",
    nodes: [
      { label: "PDF text", symbol: "book" },
      { label: "Narration", symbol: "audio" },
      { label: "MP3 + captions", symbol: "captions" },
    ],
  },
  BoardReady: {
    label: "STUDY / PLANNING",
    subtitle: "Exam preparation, broken into daily work",
    nodes: [
      { label: "Exam date", symbol: "calendar" },
      { label: "Study plan", symbol: "plan" },
      { label: "Lesson + quiz", symbol: "lesson" },
    ],
  },
  ozmed: {
    label: "AI / ASSISTANT",
    subtitle: "A conversational assistant in a local workspace",
    nodes: [
      { label: "A question", symbol: "prompt" },
      { label: "Ozmed", symbol: "assistant" },
      { label: "Your workspace", symbol: "workspace" },
    ],
  },
  "discord-translator": {
    label: "LANGUAGE / CHAT",
    subtitle: "Messages translated in the conversation",
    nodes: [
      { label: "Chat message", symbol: "chat" },
      { label: "Translation", symbol: "translate" },
      { label: "Readable in chat", symbol: "chat" },
    ],
  },
};

export const REPO_THUMBNAIL_NAMES = Object.keys(diagrams);
export const repoArtworkKey = (name: string) => `repo_artwork:${name}`;

function Symbol({ name, x, y }: { name: SymbolName; x: number; y: number }) {
  const icon: Record<SymbolName, ReactNode> = {
    person: (
      <>
        <circle cx={x} cy={y - 7} r={5} />
        <path d={`M${x - 11} ${y + 13}q2-12 11-12t11 12z`} />
      </>
    ),
    site: (
      <>
        <rect x={x - 13} y={y - 12} width="26" height="23" rx="3" />
        <path d={`M${x - 13} ${y - 5}h26m-18 10h10m-10 5h6`} />
      </>
    ),
    database: (
      <>
        <ellipse cx={x} cy={y - 9} rx="12" ry="5" />
        <path
          d={`M${x - 12} ${y - 9}v18c0 3 5 5 12 5s12-2 12-5V${y - 9}M${x - 12} ${y}c0 3 5 5 12 5s12-2 12-5`}
        />
      </>
    ),
    shield: (
      <>
        <path d={`M${x} ${y - 15}l13 5v10q0 12-13 18Q${x - 13} ${y + 12} ${x - 13} ${y}v-10z`} />
        <path d={`M${x - 6} ${y}l4 4 8-9`} />
      </>
    ),
    scope: (
      <>
        <circle cx={x - 2} cy={y - 3} r="10" />
        <path d={`M${x + 5} ${y + 5}l10 10M${x - 2} ${y - 8}v10m-5-5h10`} />
      </>
    ),
    report: (
      <>
        <path
          d={`M${x - 10} ${y - 14}h14l7 7v24h-21zM${x + 4} ${y - 14}v8h7M${x - 5} ${y}h12m-12 6h12`}
        />
      </>
    ),
    headline: (
      <>
        <path d={`M${x - 12} ${y - 12}h24v22h-24zM${x - 7} ${y - 6}h14m-14 5h10m-10 5h12`} />
        <path d={`M${x - 13} ${y + 15}h26`} />
      </>
    ),
    poster: (
      <>
        <rect x={x - 11} y={y - 15} width="22" height="30" rx="2" />
        <circle cx={x + 4} cy={y - 7} r="3" className="repo-art-accent-fill" />
        <path d={`M${x - 8} ${y + 8}l7-9 5 5 4-5 4 9z`} />
      </>
    ),
    coin: (
      <>
        <circle cx={x} cy={y} r="13" />
        <path d={`M${x + 4} ${y - 6}q-2-4-7-2-5 2-1 5l7 3q4 3-1 6-5 2-8-2m6-14v20`} />
      </>
    ),
    chart: (
      <>
        <path d={`M${x - 14} ${y + 13}h28M${x - 12} ${y + 7}l7-7 6 4 11-13`} />
        <circle cx={x + 12} cy={y - 9} r="2" className="repo-art-accent-fill" />
      </>
    ),
    bell: (
      <>
        <path d={`M${x - 11} ${y + 8}h22l-3-4v-7q0-9-8-9t-8 9v7zM${x - 3} ${y + 12}q3 5 6 0`} />
        <path d={`M${x + 11} ${y - 13}v6m-3-3h6`} className="repo-art-accent-stroke" />
      </>
    ),
    book: (
      <>
        <path d={`M${x} ${y - 11}q-9-5-17-2v25q9-3 17 2 8-5 17-2v-25q-8-3-17 2v25`} />
        <path d={`M${x - 11} ${y - 6}h7m-7 5h7m8-5h7m-7 5h7`} />
      </>
    ),
    cards: (
      <>
        <rect x={x - 12} y={y - 12} width="20" height="25" rx="2" />
        <path d={`M${x - 6} ${y - 7}h9m-9 5h9`} />
        <rect x={x - 4} y={y - 8} width="20" height="25" rx="2" className="repo-art-card" />
      </>
    ),
    quiz: (
      <>
        <circle cx={x} cy={y} r="14" />
        <path d={`M${x - 4} ${y - 5}q1-5 6-4 5 2 1 6l-3 3m0 4v1`} />
      </>
    ),
    audio: (
      <>
        <path
          d={`M${x - 12} ${y}v-2a12 12 0 0 1 24 0v2m-24 0h5v10h-5zm19 0h5v10h-5zm-14 10q2 5 10 5`}
        />
        <path d={`M${x - 3} ${y - 4}v8m6-12v16`} className="repo-art-accent-stroke" />
      </>
    ),
    captions: (
      <>
        <path d={`M${x - 13} ${y - 10}h26v20h-26zM${x - 8} ${y - 4}h6m4 0h6m-16 7h8m3 0h5`} />
        <path d={`M${x + 7} ${y + 10}l5 5v-5`} />
      </>
    ),
    calendar: (
      <>
        <rect x={x - 13} y={y - 11} width="26" height="24" rx="3" />
        <path d={`M${x - 13} ${y - 4}h26m-18-11v8m10-8v8m-11 9h4m4 0h4`} />
      </>
    ),
    plan: (
      <>
        <path
          d={`M${x - 12} ${y - 12}h24v26h-24zM${x - 6} ${y - 5}l2 2 4-5m3 3h5m-14 7 2 2 4-5m3 3h5`}
        />
      </>
    ),
    lesson: (
      <>
        <path d={`M${x - 13} ${y - 12}h26v23h-26zM${x - 7} ${y + 15}h14m-7-4v4`} />
        <path d={`M${x - 3} ${y - 7}l8 6-8 6z`} className="repo-art-accent-stroke" />
      </>
    ),
    prompt: (
      <>
        <path d={`M${x - 14} ${y - 11}h28v18h-17l-8 7v-7h-3z`} />
        <path d={`M${x - 7} ${y - 3}h14m-14 5h9`} />
      </>
    ),
    assistant: (
      <>
        <rect x={x - 13} y={y - 10} width="26" height="21" rx="7" />
        <path d={`M${x - 5} ${y + 11}v5l5-5m-7-10h.1m12 0h.1m-8 5h5`} />
        <circle cx={x + 11} cy={y - 12} r="3" className="repo-art-accent-fill" />
      </>
    ),
    workspace: (
      <>
        <path d={`M${x - 15} ${y - 8}h12l3 4h15v19h-30z`} />
        <path d={`M${x - 5} ${y + 1}h10m-10 5h10`} />
      </>
    ),
    chat: (
      <>
        <path d={`M${x - 14} ${y - 11}h28v18h-15l-9 7v-7h-4z`} />
        <path d={`M${x - 7} ${y - 4}h14m-14 6h9`} />
      </>
    ),
    translate: (
      <>
        <path d={`M${x - 13} ${y - 10}h13v17h-13zM${x} ${y - 3}h13v17H${x}`} />
        <path d={`M${x - 9} ${y - 5}h6m-3-3v2m-3 4q2 4 6 5m-2-5q-2 4-6 5m12-2h6m-3-3v3`} />
      </>
    ),
  };
  return (
    <g
      className="repo-art-symbol"
      style={{ color: "#f1f3f8" }}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icon[name]}
    </g>
  );
}

export function RepoThumbnailSvg({ name }: { name: string }) {
  const data = diagrams[name];
  if (!data) return null;
  const xs: [number, number, number] = [28, 156, 284];
  const connectors = [
    [xs[0] + 98, xs[1] - 8],
    [xs[1] + 98, xs[2] - 8],
  ] as const;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="400"
      height="300"
      viewBox="0 0 400 300"
      aria-hidden="true"
      focusable="false"
      className="h-full w-full"
    >
      <style>{`.repo-art-symbol{color:#f1f3f8}.repo-art-symbol .repo-art-accent-fill{fill:#c0f447;stroke:#c0f447}.repo-art-symbol .repo-art-accent-stroke{stroke:#c0f447}.repo-art-symbol .repo-art-card{fill:#12151b;stroke:#c0f447}`}</style>
      <rect x="14" y="14" width="372" height="272" rx="8" fill="#090b10" stroke="#3a424c" />
      <text
        x="30"
        y="39"
        fill="#c0f447"
        fontSize="8"
        fontFamily="Instrument Sans, sans-serif"
        letterSpacing="1.2"
      >
        {data.label}
      </text>
      <text
        x="30"
        y="64"
        fill="#f1f3f8"
        fontSize="15"
        fontWeight="600"
        fontFamily="Instrument Sans, sans-serif"
      >
        {name}
      </text>
      <text x="30" y="82" fill="#aeb5c2" fontSize="9" fontFamily="Instrument Sans, sans-serif">
        {data.subtitle}
      </text>
      <path d="M30 95H370" stroke="#3a424c" />
      {connectors.map(([start, end], i) => {
        return (
          <g key={i}>
            <path d={`M${start} 174H${end}`} stroke="#aeb5c2" strokeWidth="1.4" />
            <path d={`M${end - 4} 170l5 4-5 4`} fill="none" stroke="#aeb5c2" strokeWidth="1.4" />
          </g>
        );
      })}
      {data.nodes.map((node, i) => {
        const x = xs[i];
        if (x === undefined) return null;
        return (
          <g key={node.label}>
            <rect
              x={x}
              y="123"
              width="88"
              height="102"
              rx="6"
              fill="#12151b"
              stroke={i === 1 ? "#c0f447" : "#3a424c"}
              strokeWidth={i === 1 ? "1.5" : "1"}
            />
            <circle cx={x + 44} cy="160" r="22" fill="#090b10" stroke="#3a424c" />
            <Symbol name={node.symbol} x={x + 44} y={160} />
            <text
              x={x + 44}
              y="203"
              textAnchor="middle"
              fill="#f1f3f8"
              fontSize="9"
              fontFamily="Instrument Sans, sans-serif"
            >
              {node.label}
            </text>
            {i === 1 && <circle cx={x + 78} cy="131" r="3" fill="#c0f447" />}
          </g>
        );
      })}
      <text
        x="30"
        y="264"
        fill="#8993a2"
        fontSize="7"
        fontFamily="Instrument Sans, sans-serif"
        letterSpacing="1"
      >
        PUBLIC PROJECT OVERVIEW
      </text>
    </svg>
  );
}

export function RepoThumbnail({
  name,
  artworkUrl,
}: {
  name: string;
  artworkUrl?: string | undefined;
}) {
  const data = diagrams[name];
  const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const art = key.includes("ai-bug-hunter")
    ? "ai-bug-hunter.svg"
    : key.includes("portfolio") || key.includes("haider1928-github-io")
      ? "portfolio-site.svg"
      : key.includes("python")
        ? "python-tool.svg"
        : key.includes("esp32") || key.includes("voip")
          ? "iot-esp32.svg"
          : key.includes("security") || key.includes("pentest")
            ? "security-tool.svg"
            : key.includes("automation")
              ? "automation-bot.svg"
              : key.includes("agent") || key.includes("ozmed")
                ? "ai-agent.svg"
                : key.includes("web")
                  ? "web-app.svg"
                  : null;
  if (art)
    return (
      <div className="aspect-video overflow-hidden rounded-t-lg bg-[#090b10]">
        <img
          src={`/graphics/projects/${art}`}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="h-full w-full object-contain"
        />
      </div>
    );
  if (artworkUrl)
    return (
      <div className="aspect-video overflow-hidden rounded-t-lg bg-[#090b10]">
        <img src={artworkUrl} alt="" loading="lazy" className="h-full w-full object-contain" />
      </div>
    );
  return data ? (
    <div className="aspect-video overflow-hidden rounded-t-lg bg-[#090b10]">
      <RepoThumbnailSvg name={name} />
    </div>
  ) : null;
}
