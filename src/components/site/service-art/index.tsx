import { ART } from "./art";

/**
 * A service thumbnail uses the same responsive 16:10 illustration frame throughout the catalog.
 */
export function ServiceArt({
  slug,
  category,
  thumbnailUrl,
  accent,
}: {
  slug: string;
  category?: string | undefined;
  thumbnailUrl?: string | null | undefined;
  accent?: string | undefined;
}) {
  const draw = ART[slug];
  return (
    <div
      className="service-art-frame aspect-[16/10] w-full overflow-hidden"
      style={accent ? ({ "--art-accent": accent } as React.CSSProperties) : undefined}
    >
      {thumbnailUrl ? (
        <img src={thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-contain" />
      ) : draw ? (
        <svg
          viewBox="0 0 320 200"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          focusable="false"
          className="service-art-svg h-full w-full"
        >
          {draw()}
        </svg>
      ) : (
        <svg
          viewBox="0 0 320 200"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          focusable="false"
          className="service-art-svg h-full w-full"
        >
          <rect width="320" height="200" fill="var(--art-surface)" />
          <rect x="38" y="24" width="244" height="152" rx="14" fill="var(--art-panel)" />
        </svg>
      )}
    </div>
  );
}
