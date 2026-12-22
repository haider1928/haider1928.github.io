import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { Offer, Project, Service } from "@/lib/types";
import { BuyButton } from "./BuyDialog";
import { ServiceArt } from "./service-art";
import { fromPrice } from "@/lib/price";
import { accentFor } from "@/lib/palette";
import { projectArtworkPath } from "./ProjectArt";

export const statusLabel: Record<string, string> = {
  live: "Live",
  in_development: "In development",
  archived: "Archived",
  concept: "Concept",
};

export function ServiceCard({
  service,
  category,
  highlight,
  wide,
}: {
  service: Service;
  category?: string | undefined;
  highlight?: boolean | undefined;
  wide?: boolean | undefined;
}) {
  const price = fromPrice(service);
  const included = [
    ...new Set([...service.includes, ...(service.packages[0]?.features ?? [])]),
  ].slice(0, 4);
  const delivery = service.packages[0]?.delivery;
  return (
    <div
      className={`svc surface relative flex h-full flex-col overflow-hidden ${wide ? "md:grid md:grid-cols-[1.4fr_1fr]" : ""} ${highlight ? "shadow-glow" : ""}`}
    >
      <ServiceArt
        slug={service.slug}
        category={category}
        thumbnailUrl={service.thumbnail_url}
        accent={accentFor(service.category_slug)}
      />
      <div className={`flex flex-1 flex-col p-5 ${wide ? "md:p-6" : ""}`}>
        {highlight && <p className="mb-1 text-sm font-semibold text-primary">For you</p>}
        <h3 className="text-2xl font-bold">
          {/* Stretched link: the whole card opens the service, except Buy. */}
          <Link
            to="/services/$slug"
            params={{ slug: service.slug }}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {service.name}{" "}
            <ArrowRight className="svc-arrow inline h-5 w-5 text-primary" aria-hidden />
          </Link>
        </h3>
        <p className={`mt-1.5 text-muted-foreground ${wide ? "" : "flex-1"}`}>{service.tagline}</p>
        {wide && (
          <div className="mt-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              What’s included
            </p>
            <ul className="mt-2 grid gap-1.5 text-sm">
              {included.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-[0.45rem] h-1 w-1 shrink-0 rounded-full bg-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            {delivery && (
              <p className="mt-3 text-xs text-muted-foreground">
                Delivery <span className="font-medium text-foreground">{delivery}</span>
              </p>
            )}
          </div>
        )}
        <div className="mt-5 flex items-center justify-between gap-2">
          <span className="font-semibold">{price}</span>
          <BuyButton
            name={service.name}
            price={price}
            variant="primary"
            className="svc-buy relative z-10"
          />
        </div>
        <Link
          to="/assistant"
          search={{ service: service.slug }}
          className="relative z-10 mt-3 inline-flex w-fit items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Ask AI about this service <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </div>
  );
}

/** A torn ticket: coloured stub, perforation, then the deal. Shows an end date only if one is set. */
export function OfferCard({
  offer,
  accent,
  highlight,
}: {
  offer: Offer;
  accent: string;
  highlight?: boolean | undefined;
}) {
  const href = offer.service_slug ? `/services/${offer.service_slug}` : "/contact";
  return (
    <div
      className={`ticket surface ${highlight ? "shadow-glow" : ""}`}
      style={{ "--cat": accent } as React.CSSProperties}
    >
      <p className="ticket-stub font-display text-3xl font-extrabold">{offer.badge}</p>
      <div className="ticket-body">
        <h3 className="text-lg font-semibold">{offer.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{offer.description}</p>
        {offer.ends_at && (
          <p className="mt-2 font-mono text-xs text-warning">
            Ends{" "}
            {new Date(offer.ends_at).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "Asia/Karachi",
            })}
          </p>
        )}
      </div>
      <a
        href={href}
        className="ticket-cta inline-flex items-center gap-1 text-sm font-semibold hover:underline"
      >
        {offer.cta_label} <ArrowUpRight className="h-4 w-4" />
      </a>
    </div>
  );
}

export function ProjectCard({
  project,
  highlight,
}: {
  project: Project;
  highlight?: boolean | undefined;
}) {
  return (
    <Link
      to="/projects/$slug"
      params={{ slug: project.slug }}
      className={`surface lift group flex flex-col p-6 ${highlight ? "shadow-glow" : ""}`}
    >
      <div className="project-cover aspect-[5/3] overflow-hidden">
        <img
          src={projectArtworkPath(project.slug)}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="project-cover__image h-full w-full object-cover"
        />
        <span className="project-cover__label">PROJECT PREVIEW</span>
        <ArrowUpRight className="project-cover__arrow h-4 w-4" aria-hidden="true" />
      </div>
      <div className="flex items-center gap-2">
        <span
          className={`h-2 w-2 rounded-full ${project.status === "live" ? "bg-success" : "bg-warning"}`}
        />
        <span className="font-mono text-xs text-muted-foreground">
          {statusLabel[project.status]}
        </span>
      </div>
      <h3 className="mt-3 text-xl font-semibold">{project.title}</h3>
      <p className="mt-2 flex-1 text-sm text-muted-foreground">{project.summary}</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {project.tags.map((t) => (
          <span
            key={t}
            className="rounded-md bg-secondary px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
          >
            {t}
          </span>
        ))}
      </div>
    </Link>
  );
}

/** Screenshots at their own size, shrinking only when the screen is narrower. */
export function Screenshots({ project, limit }: { project: Project; limit?: number }) {
  const shots = (project.screenshots ?? []).slice(0, limit);
  return shots.map((src, i) => (
    <img
      key={src}
      src={src}
      alt={`${project.title} screenshot ${i + 1}`}
      loading="lazy"
      className="h-auto w-auto max-w-full rounded-lg border border-border"
    />
  ));
}

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-border">
      <div className="relative mx-auto max-w-6xl px-4 py-14 md:py-20">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight md:text-5xl">{title}</h1>
        {children && <div className="mt-4 max-w-2xl text-muted-foreground">{children}</div>}
      </div>
    </section>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="surface grid place-items-center px-6 py-14 text-center">
      <p className="font-mono text-sm text-primary">Nothing here yet</p>
      <p className="mt-2 text-lg font-semibold">{title}</p>
      {children && <div className="mt-2 max-w-md text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}
