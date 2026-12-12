import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { contentQuery } from "@/lib/content";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { OfferCard, ServiceCard } from "@/components/site/cards";
import { BuyButton } from "@/components/site/BuyDialog";
import { ServiceArt } from "@/components/site/service-art";
import { fromPrice, packagePrice } from "@/lib/price";
import { accentFor, offerAccent } from "@/lib/palette";

export const Route = createFileRoute("/services/$slug")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(contentQuery);
    const s = data.services.find((x) => x.slug === params.slug);
    if (!s) throw notFound();
    return { name: s.name, tagline: s.tagline, summary: s.summary };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name} — Haider Mohsin` },
          { name: "description", content: loaderData.summary },
          { property: "og:title", content: `${loaderData.name} — Haider Mohsin` },
          { property: "og:description", content: loaderData.tagline },
          { property: "og:type", content: "product" },
        ]
      : [{ title: "Service unavailable" }, { name: "robots", content: "noindex" }],
  }),
  component: ServiceDetail,
});

function ServiceDetail() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(contentQuery);
  const s = data.services.find((x) => x.slug === slug)!;
  const category = data.categories.find((c) => c.slug === s.category_slug);
  const related = data.services
    .filter((x) => x.category_slug === s.category_slug && x.slug !== s.slug)
    .slice(0, 3);
  const offers = data.offers.filter((o) => o.service_slug === s.slug);
  const fiverr = s.fiverr_url || data.settings.fiverr_url;
  const price = fromPrice(s);
  const accent = accentFor(s.category_slug);

  return (
    <div style={{ "--cat": accent } as React.CSSProperties}>
      <section key={s.slug} className="cat-band">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 md:grid-cols-[1fr_1.1fr] md:py-14">
          <div>
            <nav className="rise font-mono text-xs text-muted-foreground" aria-label="Breadcrumb">
              <Link to="/services" className="hover:text-foreground">
                services
              </Link>{" "}
              / <span>{category?.name.toLowerCase()}</span>
            </nav>
            <h1 className="rise mt-4 text-5xl font-extrabold md:text-6xl">{s.name}</h1>
            <p className="rise mt-3 text-xl text-muted-foreground" style={{ animationDelay: "40ms" }}>
              {s.tagline}
            </p>
            <p className="rise mt-6 text-2xl font-bold" style={{ animationDelay: "80ms" }}>
              {price}
            </p>
            <div
              className="rise mt-4 flex flex-wrap items-center gap-x-6 gap-y-3"
              style={{ animationDelay: "80ms" }}
            >
              <BuyButton
                name={s.name}
                price={price}
                fiverrUrl={s.fiverr_url}
                size="lg"
                variant="primary"
              />
              <Link to="/contact" className="text-sm font-medium underline underline-offset-4">
                Send a detailed request
              </Link>
              {fiverr && (
                <a
                  href={fiverr}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-muted-foreground underline underline-offset-4"
                >
                  Order on Fiverr
                </a>
              )}
            </div>
          </div>
          <div className="rise surface overflow-hidden" style={{ animationDelay: "40ms" }}>
            <ServiceArt
              slug={s.slug}
              category={category?.name}
              thumbnailUrl={s.thumbnail_url}
              accent={accent}
              intro
            />
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14">
        <p className="max-w-2xl text-lg leading-relaxed">{s.description}</p>
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <h2 className="text-xl font-bold">What's included</h2>
            <ul className="mt-4 grid gap-2.5">
              {s.includes.map((i) => (
                <li key={i} className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-(--cat)" />
                  {i}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-xl font-bold">Who it's for</h2>
            <ul className="mt-4 grid gap-2.5">
              {s.audience.map((i) => (
                <li key={i} className="surface px-4 py-3 text-sm">
                  {i}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold">How it works</h2>
          <ol className="mt-4 grid gap-3 md:grid-cols-4">
            {s.process.map((p, i) => (
              <li key={p.title} className="surface p-5">
                <span className="font-mono text-sm text-(--cat)">0{i + 1}</span>
                <p className="mt-2 font-semibold">{p.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{p.body}</p>
              </li>
            ))}
          </ol>
        </div>

        {s.packages.length > 0 && (
          <div>
            <h2 className="text-xl font-bold">Packages</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {s.packages.map((p) => (
                <div key={p.name} className="surface flex flex-col p-6">
                  <p className="font-semibold">{p.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>
                  <p className="mt-4 text-2xl font-bold">
                    {packagePrice(p)}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">{p.delivery}</p>
                  <ul className="mt-4 grid flex-1 gap-2 text-sm">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-2">
                        <Check className="h-4 w-4 text-(--cat)" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <BuyButton
                    name={`${s.name} · ${p.name}`}
                    price={packagePrice(p)}
                    fiverrUrl={s.fiverr_url}
                    className="mt-5 h-10 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {offers.length > 0 && (
          <div className="grid gap-3">
            {offers.map((o) => (
              <OfferCard
                key={o.slug}
                offer={o}
                accent={offerAccent(o.service_slug, data.services)}
                highlight
              />
            ))}
          </div>
        )}

        {s.faqs.length > 0 && (
          <div>
            <h2 className="text-xl font-bold">FAQs</h2>
            <Accordion type="single" collapsible className="mt-3">
              {s.faqs.map((f) => (
                <AccordionItem key={f.question} value={f.question}>
                  <AccordionTrigger>{f.question}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{f.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        )}

        {related.length > 0 && (
          <div>
            <h2 className="text-xl font-bold">Related services</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <ServiceCard key={r.slug} service={r} category={category?.name} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
