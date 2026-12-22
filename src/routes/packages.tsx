import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { BuyButton } from "@/components/site/BuyDialog";
import { PageHeader } from "@/components/site/cards";
import { contentQuery } from "@/lib/content";
import { listActivePackages } from "@/lib/package.functions";
import { money } from "@/lib/price";

const packagesQuery = queryOptions({
  queryKey: ["active-packages"],
  queryFn: () => listActivePackages(),
});

export const Route = createFileRoute("/packages")({
  head: () => ({
    meta: [
      { title: "Packages — Haider Mohsin" },
      {
        name: "description",
        content:
          "Compare service packages with clear inclusions, exclusions and indicative prices.",
      },
      { property: "og:title", content: "Service packages — Haider Mohsin" },
      {
        property: "og:description",
        content: "Transparent bundles built from the existing service catalog.",
      },
    ],
  }),
  component: PackagesPage,
});

function PackagesPage() {
  const { data: packages } = useSuspenseQuery(packagesQuery);
  const { data: content } = useSuspenseQuery(contentQuery);

  return (
    <>
      <PageHeader eyebrow="Packages" title="A good place to begin">
        Each total comes from the listed prices of the included services. No bundle discount is
        applied unless one is explicitly shown. Haider reviews scope before any payment is due.
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 pb-14 pt-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <p className="max-w-xl text-sm leading-6 text-muted-foreground">
            Prices are shown in USD for international clients. Lahore and Pakistan-based clients can
            request a PKR quote. Platform connections have their own setup requirements, and each
            package states what is and isn’t included.
          </p>
          <Link
            to="/assistant"
            search={{ service: undefined }}
            className="press inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-semibold hover:border-primary/60"
          >
            <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
            Ask AI which package fits me
          </Link>
        </div>

        {packages.length ? (
          <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
            {packages.map((item) => {
              const services = item.included_services.map((selection) => {
                const service = content.services.find((row) => row.slug === selection.service_slug);
                const servicePackage = service?.packages.find(
                  (row) => row.name === selection.package_name,
                );
                return {
                  key: `${selection.service_slug}:${selection.package_name}`,
                  label: `${service?.name ?? selection.service_slug} · ${selection.package_name}`,
                  features: servicePackage?.features ?? [],
                };
              });
              return (
                <article key={item.slug} className="surface flex flex-col p-5 md:p-6">
                  <img
                    src={`/graphics/badges/tiers/${item.slug === "website-starter" ? "starter" : item.slug === "growth-stack" ? "growth" : "scale"}.svg`}
                    alt=""
                    aria-hidden="true"
                    className="mb-4 h-20 w-20 object-contain"
                    loading="lazy"
                  />
                  <h2 className="mt-3 font-display text-3xl font-extrabold">{item.name}</h2>
                  <p className="mt-2 min-h-12 text-sm text-muted-foreground">{item.tagline}</p>

                  <div className="mt-6 border-y border-border py-4">
                    <p className="font-mono text-xs text-muted-foreground">Package price</p>
                    <p className="mt-1 text-3xl font-bold">{money(item.final_price_usd)}</p>
                    {item.discount_percent > 0 ? (
                      <p className="mt-1 text-xs text-primary">
                        {item.discount_percent}% off the listed service total
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">
                        No bundle discount applied
                      </p>
                    )}
                  </div>

                  <div className="mt-5">
                    <p className="text-sm font-semibold">Included services</p>
                    <ul className="mt-2 grid gap-2">
                      {services.map((service) => (
                        <li key={service.key} className="text-sm">
                          <span className="font-medium">{service.label}</span>
                          {!!service.features.length && (
                            <ul className="mt-1 grid gap-1 pl-1 text-muted-foreground">
                              {service.features.map((feature) => (
                                <li key={feature} className="flex items-start gap-2">
                                  <Check
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                                    aria-hidden
                                  />
                                  {feature}
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 grid gap-4 text-sm">
                    <div>
                      <h3 className="font-semibold">Included</h3>
                      <ul className="mt-2 grid gap-1.5 text-muted-foreground">
                        {item.included.map((text) => (
                          <li key={text} className="flex items-start gap-2">
                            <Check
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                              aria-hidden
                            />
                            {text}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold">Not included</h3>
                      <ul className="mt-2 grid gap-1.5 text-muted-foreground">
                        {item.excluded.map((text) => (
                          <li key={text} className="flex items-start gap-2">
                            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
                            {text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <p className="mt-5 font-mono text-xs text-muted-foreground">
                    Delivery: {item.delivery_time}
                  </p>
                  <BuyButton
                    name={item.name}
                    price={money(item.final_price_usd)}
                    packageSlug={item.slug}
                    label="Get this"
                    variant="primary"
                    className="mt-6 h-11 w-full text-sm"
                  />
                </article>
              );
            })}
          </div>
        ) : (
          <div className="surface p-8 text-center">
            <h2 className="text-xl font-semibold">Packages are being updated</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Browse the services or ask the assistant for a recommendation.
            </p>
            <Link
              to="/services"
              className="mt-4 inline-flex items-center gap-2 text-primary underline"
            >
              Browse services <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        )}
        <p className="mt-6 max-w-3xl text-xs leading-5 text-muted-foreground">
          Displayed prices are based on listed service package prices. They are not a payment
          request; the final scope is confirmed in the order review.
        </p>
      </section>
    </>
  );
}
