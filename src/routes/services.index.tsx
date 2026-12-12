import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { contentQuery } from "@/lib/content";
import { useVisitor } from "@/lib/visitor";
import { useCardReveal } from "@/components/site/useCardReveal";
import { EmptyState, OfferCard, PageHeader, ServiceCard } from "@/components/site/cards";
import { offerAccent } from "@/lib/palette";

export const Route = createFileRoute("/services/")({
  head: () => ({
    meta: [
      { title: "Services — Haider Mohsin" },
      {
        name: "description",
        content:
          "Browse web development, pentesting, security scans, recon, Python, automation, agentic AI and Python teaching services.",
      },
      { property: "og:title", content: "Service catalog — Haider Mohsin" },
      {
        property: "og:description",
        content: "Websites, development, security, AI and Python lessons at fixed package prices.",
      },
    ],
  }),
  component: Services,
});

function Services() {
  const { data } = useSuspenseQuery(contentQuery);
  const { purpose } = useVisitor();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const page = useRef<HTMLDivElement>(null);
  useCardReveal(page, `${cat}|${q}`);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const mine = (k: string[]) => Number(!!purpose && k.includes(purpose));
    return data.categories
      .filter((c) => cat === "all" || c.slug === cat)
      .map((c) => ({
        ...c,
        services: data.services
          .filter(
            (s) =>
              s.category_slug === c.slug &&
              (!term ||
                [s.name, s.tagline, s.summary, ...s.includes]
                  .join(" ")
                  .toLowerCase()
                  .includes(term)),
          )
          .sort(
            (a, b) =>
              mine(b.purpose_keys) - mine(a.purpose_keys) ||
              Number(b.featured) - Number(a.featured) ||
              a.sort_order - b.sort_order,
          ),
      }))
      .filter((c) => c.services.length);
  }, [data, q, cat, purpose]);

  return (
    <>
      <PageHeader eyebrow="Catalog" title="Services">
        Indicative estimates, not fixed quotes. The exact scope and final price are agreed before
        work starts.
      </PageHeader>
      <div ref={page} className="mx-auto max-w-6xl px-4 py-10">
        <label className="relative block">
          <span className="sr-only">Search services</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search services…"
            className="h-11 w-full rounded-md border border-input bg-card pl-9 pr-3 text-sm"
          />
        </label>
        <div className="mt-4 flex gap-2 overflow-x-auto p-1" aria-label="Categories">
          {[{ slug: "all", name: "All" }, ...data.categories].map((c) => (
            <button
              key={c.slug}
              aria-pressed={cat === c.slug}
              onClick={() => setCat(c.slug)}
              className={`press shrink-0 rounded-full border px-4 py-1.5 text-sm ${cat === c.slug ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/60"}`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {groups.map((c) => (
          <section key={c.slug} className="mt-14">
            <h2 className="text-3xl font-extrabold md:text-4xl">{c.name}</h2>
            <p className="mt-1 text-muted-foreground">{c.description}</p>
            <ul className="mt-6 grid gap-6 md:grid-cols-2">
              {c.services.map((s, i) => {
                // An odd group leads with one wide card, so no card is left alone.
                const wide = i === 0 && c.services.length % 2 === 1;
                return (
                  <li key={s.slug} data-reveal className={wide ? "md:col-span-2" : ""}>
                    <ServiceCard
                      service={s}
                      category={c.name}
                      wide={wide}
                      highlight={!!purpose && s.purpose_keys.includes(purpose)}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {groups.length === 0 && (
          <EmptyState title="No services match">Try a different search or category.</EmptyState>
        )}

        {data.offers.length > 0 && (
          <div className="mt-16">
            <h2 className="mb-5 text-2xl font-bold">Current offers</h2>
            <div className="grid gap-3">
              {data.offers.map((o) => (
                <OfferCard
                  key={o.slug}
                  offer={o}
                  accent={offerAccent(o.service_slug, data.services)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
