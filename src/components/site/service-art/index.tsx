import { useEffect, useState } from "react";
import { ART } from "./art";

/**
 * A service's thumbnail: an uploaded image if set, else its drawing, else the category name.
 * `intro` plays the drawing's motion once on mount (detail page) instead of on hover.
 */
export function ServiceArt({
  slug,
  category,
  thumbnailUrl,
  accent,
  intro = false,
}: {
  slug: string;
  category?: string | undefined;
  thumbnailUrl?: string | null | undefined;
  accent?: string | undefined;
  intro?: boolean;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!intro) return;
    setOn(false);
    const t = setTimeout(() => setOn(true), 350);
    return () => clearTimeout(t);
  }, [intro, slug]);
  const draw = ART[slug];
  return (
    <div
      className="aspect-[4/3] w-full overflow-hidden bg-secondary"
      style={accent ? ({ "--art-ac": accent } as React.CSSProperties) : undefined}
    >
      {thumbnailUrl ? (
        <img src={thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : draw ? (
        <svg
          viewBox="0 0 400 300"
          aria-hidden="true"
          focusable="false"
          className={`art h-full w-full ${intro ? "art-intro" : ""} ${on ? "is-on" : ""}`}
        >
          {draw()}
        </svg>
      ) : (
        <p className="flex h-full items-end p-6 font-display text-5xl font-extrabold leading-none">
          {category ?? "Service"}
        </p>
      )}
    </div>
  );
}
