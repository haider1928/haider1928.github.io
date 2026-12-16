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
  return (
    <div
      className="service-art-frame aspect-[16/10] w-full overflow-hidden"
      data-category={category}
      style={accent ? ({ "--art-accent": accent } as React.CSSProperties) : undefined}
    >
      <img
        src={`/graphics/services/${slug}.svg`}
        alt=""
        aria-hidden="true"
        loading="lazy"
        className="h-full w-full object-cover"
        onError={(event) => {
          if (thumbnailUrl) event.currentTarget.src = thumbnailUrl;
        }}
      />
    </div>
  );
}
