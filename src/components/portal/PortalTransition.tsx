import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

export type PortalIntroKind = "login" | "register" | "account" | "portal";

const introCopy: Record<PortalIntroKind, { headline: string; subline: string }> = {
  register: {
    headline: "Bring the rough idea.",
    subline: "We'll shape it into something real.",
  },
  login: {
    headline: "Welcome back.",
    subline: "Your ideas are right where you left them.",
  },
  account: {
    headline: "Everything you're building.",
    subline: "Gathered in one place.",
  },
  portal: {
    headline: "From first spark to shipped.",
    subline: "Opening your workspace.",
  },
};

const points = [
  { x: 138, y: 120, dx: "-62px", dy: "-34px" },
  { x: 258, y: 84, dx: "34px", dy: "-54px" },
  { x: 425, y: 95, dx: "68px", dy: "-36px" },
  { x: 573, y: 142, dx: "56px", dy: "26px" },
  { x: 182, y: 270, dx: "-74px", dy: "26px" },
  { x: 325, y: 312, dx: "-20px", dy: "58px" },
  { x: 510, y: 292, dx: "66px", dy: "42px" },
  { x: 605, y: 232, dx: "74px", dy: "-4px" },
  { x: 103, y: 202, dx: "-55px", dy: "0px" },
  { x: 362, y: 142, dx: "4px", dy: "-65px" },
  { x: 455, y: 228, dx: "46px", dy: "8px" },
  { x: 278, y: 212, dx: "-54px", dy: "8px" },
];

const storageKey = (kind: PortalIntroKind) => `portal-transition-seen:${kind}`;

function wasSeen(kind: PortalIntroKind) {
  try {
    return window.localStorage.getItem(storageKey(kind)) === "true";
  } catch {
    return false;
  }
}

function markSeen(kind: PortalIntroKind) {
  try {
    window.localStorage.setItem(storageKey(kind), "true");
  } catch {
    // Storage can be disabled; the intro still works for this visit.
  }
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function PortalTransition({
  kind,
  loading,
  failed,
  onRetry,
  children,
}: {
  kind: PortalIntroKind;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  children: ReactNode;
}) {
  const [duration, setDuration] = useState(() => {
    if (typeof window === "undefined") return 3000;
    return prefersReducedMotion() ? 320 : wasSeen(kind) ? 1200 : 3000;
  });
  const [reducedMotion, setReducedMotion] = useState(
    () => typeof window !== "undefined" && prefersReducedMotion(),
  );
  const [finished, setFinished] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [visible, setVisible] = useState(true);
  const copy = introCopy[kind];
  const style = {
    "--intro-duration": `${duration}ms`,
    "--point-duration": `${duration * 0.42}ms`,
    "--sketch-duration": `${duration * 0.44}ms`,
    "--wire-duration": `${duration * 0.3}ms`,
    "--copy-duration": `${duration * 0.26}ms`,
    "--point-delay": `${duration * 0.03}ms`,
    "--sketch-delay": `${duration * 0.18}ms`,
    "--wire-delay": `${duration * 0.51}ms`,
    "--copy-delay": `${duration * 0.24}ms`,
    "--subtitle-delay": `${duration * 0.66}ms`,
    "--exit-duration": reducedMotion ? "180ms" : "460ms",
  } as CSSProperties;

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const nextDuration = reduced ? 320 : wasSeen(kind) ? 1200 : 3000;
    setReducedMotion(reduced);
    setDuration(nextDuration);
    setFinished(false);
    setTimedOut(false);
    setVisible(true);
    markSeen(kind);

    const timeout = window.setTimeout(() => setFinished(true), nextDuration);
    return () => window.clearTimeout(timeout);
  }, [kind]);

  useEffect(() => {
    if (finished) return;
    const skip = () => setFinished(true);
    const skipFromKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      skip();
    };
    window.addEventListener("click", skip, true);
    window.addEventListener("keydown", skipFromKey, true);
    return () => {
      window.removeEventListener("click", skip, true);
      window.removeEventListener("keydown", skipFromKey, true);
    };
  }, [finished]);

  useEffect(() => {
    if (!finished || !loading || failed) return;
    const timeout = window.setTimeout(() => setTimedOut(true), 8000);
    return () => window.clearTimeout(timeout);
  }, [failed, finished, loading]);

  useEffect(() => {
    if (loading) return;
    setTimedOut(false);
  }, [loading]);

  useEffect(() => {
    if (!finished || loading || failed || timedOut) return;
    const timeout = window.setTimeout(() => setVisible(false), reducedMotion ? 180 : 460);
    return () => window.clearTimeout(timeout);
  }, [failed, finished, loading, reducedMotion, timedOut]);

  const errorMessage = failed
    ? "We couldn't check your sign-in. Please try again."
    : "Your workspace is taking longer than usual to open.";

  return (
    <>
      {children}
      {visible && (
        <div
          key={kind}
          className={[
            "portal-transition",
            reducedMotion ? "portal-transition--reduced" : "",
            finished && (loading || failed || timedOut) ? "portal-transition--held" : "",
            finished && !loading && !failed && !timedOut ? "portal-transition--exiting" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          style={style}
          role="status"
          aria-live="polite"
          aria-busy={loading && !failed && !timedOut}
        >
          <div className="portal-transition-content">
            <svg
              className="portal-transition-art"
              viewBox="0 0 720 400"
              fill="none"
              aria-hidden="true"
            >
              <g className="portal-transition-sketch">
                {kind === "login" || kind === "register" ? (
                  <>
                    <path pathLength={1} d="M216 48 488 59 505 345 224 356 209 66Z" />
                    <path
                      pathLength={1}
                      d="m254 113 190-4m-177 43 198 3m-184 52 175-2m-166 45 150 4"
                    />
                    <path pathLength={1} d="m285 291 130 2" />
                  </>
                ) : (
                  <>
                    <path pathLength={1} d="m95 76 510-8 12 273-513 8Z" />
                    <path pathLength={1} d="m172 75 4 274m-77-207 508-5m-417 7 3 199m5-130 407-3" />
                    <path
                      pathLength={1}
                      d="m207 181 94-2 2 58-95 2Zm125-1 110 2-1 57-108-1Zm142 1 101-1 1 57-101 2Z"
                    />
                  </>
                )}
              </g>
              <g className="portal-transition-wire">
                {kind === "login" || kind === "register" ? (
                  <>
                    <path pathLength={1} d="M222 52h276v294H222z" />
                    <path pathLength={1} d="M258 112h204M258 160h204M258 208h204M258 256h204" />
                    <path pathLength={1} d="M275 301h170" />
                  </>
                ) : (
                  <>
                    <path pathLength={1} d="M92 68h520v280H92z" />
                    <path pathLength={1} d="M172 68v280M92 139h520" />
                    <path
                      pathLength={1}
                      d="M197 169h112v76H197zM331 169h120v76H331zM473 169h112v76H473z"
                    />
                    <path pathLength={1} d="M197 266h388M197 292h318M197 318h354" />
                  </>
                )}
              </g>
              <g className="portal-transition-points">
                {points.map((point, index) => (
                  <circle
                    key={`${point.x}-${point.y}`}
                    cx={point.x}
                    cy={point.y}
                    r={index % 3 === 0 ? 2.5 : 1.7}
                    style={
                      {
                        "--drift-x": point.dx,
                        "--drift-y": point.dy,
                        "--point-delay": `${duration * 0.03 + index * 18}ms`,
                      } as CSSProperties
                    }
                  />
                ))}
              </g>
            </svg>
            <div className="portal-transition-copy">
              <h1 className="portal-transition-title" aria-label={copy.headline}>
                {copy.headline.split(" ").map((word, index, words) => (
                  <span
                    className="portal-transition-word"
                    key={`${word}-${index}`}
                    aria-hidden="true"
                    style={
                      {
                        "--word-delay": `${duration * 0.24 + index * Math.min(120, duration * 0.045)}ms`,
                      } as CSSProperties
                    }
                  >
                    {word}
                    {index < words.length - 1 ? " " : ""}
                  </span>
                ))}
              </h1>
              <p className="portal-transition-subline">{copy.subline}</p>
              {finished && (failed || timedOut) && (
                <div className="portal-transition-error" role="alert">
                  <p>{errorMessage}</p>
                  <button
                    type="button"
                    className="portal-transition-retry"
                    onClick={() => {
                      setTimedOut(false);
                      onRetry();
                    }}
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
