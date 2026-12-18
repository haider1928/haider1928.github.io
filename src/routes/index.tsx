import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { contentQuery } from "@/lib/content";
import { Showcase } from "@/components/portal/Showcase";
import { useVisitor } from "@/lib/visitor";
import { useRef } from "react";
import { ProjectArt } from "@/components/site/ProjectArt";
import { useHomeMotion } from "@/components/site/useHomeMotion";
import { OfferCard, Screenshots, ServiceCard } from "@/components/site/cards";
import { groupSkills } from "@/lib/skills";
import { offerAccent } from "@/lib/palette";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Haider Mohsin — Web Development, Pentesting & AI Agents" },
      {
        name: "description",
        content:
          "Hire Haider Mohsin for connected web apps, AI agents, booking systems, automation and SaaS development. Built for real businesses worldwide.",
      },
      { property: "og:title", content: "Haider Mohsin — Developer & Security Practitioner" },
      {
        property: "og:description",
        content:
          "Connected websites, SaaS products, AI agents and business automation. Built personally by Haider Mohsin.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const page = useRef<HTMLDivElement>(null);
  useHomeMotion(page);
  const { data } = useSuspenseQuery(contentQuery);
  const { purpose } = useVisitor();
  const s = data.settings;
  const match = (keys: string[]) => !!purpose && keys.includes(purpose);

  const services = [...data.services].sort(
    (a, b) =>
      Number(match(b.purpose_keys)) - Number(match(a.purpose_keys)) || a.sort_order - b.sort_order,
  );
  const featuredServices = (
    purpose
      ? services.filter((x) => match(x.purpose_keys) || x.featured)
      : services.filter((x) => x.featured)
  ).slice(0, 6);
  const offers = [...data.offers]
    .sort((a, b) => Number(match(b.purpose_keys)) - Number(match(a.purpose_keys)))
    .slice(0, 3);
  const projects = data.projects.filter((x) => x.featured);
  const skills = groupSkills(s.skills);
  const heroWords = s.hero_title.split(" ");

  return (
    <div ref={page}>
      <section className="relative overflow-hidden">
        <div className="hero-grid" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 pb-12 pt-10 md:grid-cols-[1.05fr_0.95fr] md:pt-14">
          <div>
            <p className="hero-follow inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 font-mono text-xs text-muted-foreground">
              <span className="status-dot" aria-hidden />
              {s.availability} · {s.location}
            </p>
            <h1 className="mt-5 font-display text-[clamp(3.2rem,min(12.5vw,15svh),6.5rem)] font-black leading-[0.86] tracking-tight md:text-[clamp(3.4rem,min(7.4vw,15svh),7.5rem)]">
              {heroWords.map((w, i) => (
                <span key={i}>
                  <span className="hero-mask">
                    <span
                      className="hero-word"
                      style={
                        {
                          "--d": `${Math.round(40 + 260 * Math.sqrt(i / Math.max(1, heroWords.length - 1)))}ms`,
                        } as React.CSSProperties
                      }
                    >
                      {w}
                    </span>
                  </span>{" "}
                </span>
              ))}
            </h1>
            <p className="hero-follow mt-6 max-w-xl text-lg text-muted-foreground">
              {s.hero_subtitle}
            </p>
            <div className="hero-follow mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                to="/assistant"
                search={{ service: undefined }}
                className="press nudge inline-flex h-12 items-center gap-2 rounded-md bg-primary px-6 font-semibold text-primary-foreground"
              >
                Try the AI advisor <ArrowRight className="nudge-arrow h-4 w-4" />
              </Link>
              <Link to="/services" className="font-medium underline underline-offset-4">
                Browse services
              </Link>
              <Link to="/contact" className="font-medium underline underline-offset-4">
                Start a project
              </Link>
            </div>
          </div>
          <div className="mx-auto w-full max-w-md md:max-w-none">
            <img
              src="/graphics/home/hero-illustration.svg"
              alt="Connected shop, web, security, Python, and AI services"
              className="h-auto w-full"
              width="600"
              height="440"
              fetchPriority="high"
            />
          </div>
        </div>
      </section>

      {skills.length > 0 && (
        <dl
          aria-label="Skills"
          className="mx-auto grid max-w-6xl gap-4 border-y border-border px-4 py-5 md:grid-cols-3 md:gap-8"
        >
          {skills.map((g) => (
            <div key={g.name} className="border-l-2 pl-3" style={{ borderColor: g.color }}>
              <dt className="font-display text-2xl font-extrabold" style={{ color: g.color }}>
                {g.name}
              </dt>
              <dd className="mt-1 font-mono text-sm leading-relaxed text-muted-foreground">
                {g.items.join(" · ")}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <Showcase />

      <section className="theme-paper mt-20 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mb-8 flex items-end justify-between gap-4">
            <h2 data-heading className="text-3xl font-extrabold md:text-5xl">
              What I can build for you
            </h2>
            <Link
              to="/services"
              className="shrink-0 text-sm font-semibold text-primary hover:underline"
            >
              All services →
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {featuredServices.map((x) => (
              <div key={x.slug} data-card>
                <ServiceCard
                  service={x}
                  category={data.categories.find((c) => c.slug === x.category_slug)?.name}
                  highlight={match(x.purpose_keys)}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="statement mt-0" aria-label="Ship it. Break it. Fix it.">
        <div className="statement-row" data-scrub data-from="0" data-to="-16" aria-hidden="true">
          {["Ship it.", "Break it.", "Fix it.", "Ship it.", "Break it.", "Fix it."].map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>
        <div
          className="statement-row outline"
          style={{ marginLeft: "-16vw" }}
          data-scrub
          data-from="-16"
          data-to="0"
          aria-hidden="true"
        >
          {["Fix it.", "Ship it.", "Break it.", "Fix it.", "Ship it.", "Break it."].map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>
      </div>

      {offers.length > 0 && (
        <Section title="Current offers" link={{ to: "/offers", label: "All offers" }}>
          <div className="grid gap-3">
            {offers.map((o) => (
              <div key={o.slug} data-card>
                <OfferCard
                  offer={o}
                  accent={offerAccent(o.service_slug, data.services)}
                  highlight={match(o.purpose_keys)}
                />
              </div>
            ))}
          </div>
        </Section>
      )}

      {projects.length > 0 && (
        <Section title="My own projects" link={{ to: "/projects", label: "All projects" }}>
          <ul className="grid gap-5 md:grid-cols-2">
            {projects.map((x) => (
              <li key={x.slug} data-card className="surface overflow-hidden">
                <div className="aspect-[5/3] w-full overflow-hidden">
                  {x.screenshots?.length ? (
                    <Screenshots project={x} limit={1} />
                  ) : (
                    <ProjectArt slug={x.slug} />
                  )}
                </div>
                <div className="p-5">
                  <h3 className="text-3xl font-bold">
                    <Link
                      to="/projects/$slug"
                      params={{ slug: x.slug }}
                      className="hover:underline"
                    >
                      {x.title}
                    </Link>
                  </h3>
                  <p className="mt-2 text-muted-foreground">{x.summary}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <section className="mx-auto mt-20 max-w-6xl px-4">
        <div
          data-cta
          className="overflow-hidden rounded-lg bg-[#11141b] bg-cover bg-center p-8 text-foreground md:p-14"
          style={{ backgroundImage: "url('/graphics/home/cta-band-background.svg')" }}
        >
          <h2 className="text-5xl font-extrabold text-primary md:text-7xl">Have something in mind?</h2>
          <p className="mt-3 max-w-lg text-foreground/80">
            Tell me what you need. Even a rough idea is enough to start.
          </p>
          <Link
            to="/contact"
            className="press nudge mt-6 inline-flex h-12 items-center gap-2 rounded-md bg-background px-6 font-semibold text-foreground"
          >
            Start a request <ArrowRight className="nudge-arrow h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}

function Section({
  title,
  link,
  children,
}: {
  title: string;
  link?: { to: "/services" | "/offers" | "/projects"; label: string };
  children: React.ReactNode;
}) {
  return (
    <section className="mx-auto mt-20 max-w-6xl px-4">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h2 data-heading className="text-3xl font-extrabold md:text-5xl">
            {title}
          </h2>
        </div>
        {link && (
          <Link to={link.to} className="shrink-0 text-sm font-medium text-primary hover:underline">
            {link.label} →
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
