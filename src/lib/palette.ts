/** Each service category has its own colour. The values live in styles.css (:root and .theme-paper). */
const BY_CATEGORY: Record<string, string> = {
  "business-websites": "var(--c-web)",
  development: "var(--c-dev)",
  security: "var(--c-sec)",
  "ai-automation": "var(--c-ai)",
  learning: "var(--c-learn)",
};

export const accentFor = (categorySlug?: string | null) =>
  (categorySlug && BY_CATEGORY[categorySlug]) || "var(--primary)";

/** An offer takes the colour of the service it discounts. */
export const offerAccent = (
  serviceSlug: string | null,
  services: { slug: string; category_slug: string }[],
) => accentFor(services.find((s) => s.slug === serviceSlug)?.category_slug);
