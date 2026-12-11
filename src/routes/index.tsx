import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, MessagesSquare } from "lucide-react";
import { contentQuery } from "@/lib/content";
import { Showcase } from "@/components/portal/Showcase";
import { useVisitor } from "@/lib/visitor";
import { groupAchievements } from "@/lib/achievements";
import { useRef } from "react";
import { useHomeMotion } from "@/components/site/useHomeMotion";
import { OfferCard, ProjectCard } from "@/components/site/cards";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Haider Mohsin — Web Development, Pentesting & AI Agents" },
      {
        name: "description",
        content:
          "Hire Haider Mohsin for web development, security testing, automation, agentic AI and Python lessons. Based in Lahore, working worldwide.",
      },
      { property: "og:title", content: "Haider Mohsin — Developer & Security Practitioner" },
      {
        property: "og:description",
        content:
          "Web development, security testing, AI agents, automation and Python lessons. Pick what you need.",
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
  const projects = data.projects.filter((x) => x.featured).slice(0, 2);
  const skills = (s.skills ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  const heroWords = s.hero_title.split(" ");
  const ga = groupAchievements(data.achievements);
  const topAchievements = [...ga.hardware, ...ga.live, ...ga.community, ...ga.other].slice(0, 3);

  return (
    <div ref={page}>
      <section data-hero className="relative overflow-hidden">
        <div className="hero-grid" aria-hidden />
        <div className="hero-glow" data-glow aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-14 md:pt-24">
          <p className="hero-follow inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 font-mono text-xs text-muted-foreground">
            <span className="status-dot" aria-hidden />
            {s.availability} · {s.location}
          </p>
          <h1 className="mt-6 font-display text-[clamp(3.6rem,14vw,12.5rem)] font-black leading-[0.86] tracking-tight">
            {heroWords.map((w, i) => (
              <span key={i}>
                <span className="hero-mask">
                  <span
                    className="hero-word"
                    style={
                      {
                        "--d": `${Math.round(70 + 460 * Math.sqrt(i / Math.max(1, heroWords.length - 1)))}ms`,
                      } as React.CSSProperties
                    }
                  >
                    {w}
                  </span>
                </span>{" "}
              </span>
            ))}
          </h1>
          <div className="mt-10 grid gap-8 md:grid-cols-[1.2fr_1fr] md:items-end">
            <p className="hero-follow max-w-xl text-lg text-muted-foreground">{s.hero_subtitle}</p>
            <div className="hero-follow flex flex-wrap gap-3 md:justify-end">
              <Link
                to="/services"
                data-magnetic
                className="press nudge inline-flex h-12 items-center gap-2 rounded-md bg-primary px-6 font-semibold text-primary-foreground"
              >
                Browse services <ArrowRight className="nudge-arrow h-4 w-4" />
              </Link>
              <Link
                to="/assistant"
                data-magnetic
                className="press inline-flex h-12 items-center gap-2 rounded-md border border-input px-5 font-medium hover:border-primary"
              >
                <MessagesSquare className="h-4 w-4" aria-hidden /> Ask the AI
              </Link>
              <Link
                to="/contact"
                data-magnetic
                className="press inline-flex h-12 items-center rounded-md border border-input px-5 font-medium hover:border-primary"
              >
                Start a request
              </Link>
            </div>
          </div>
        </div>
      </section>

      {skills.length > 0 && (
        <div className="ticker mx-auto max-w-6xl border-y border-border py-3" aria-label="Skills">
          <div data-track className="ticker-track font-mono text-sm text-muted-foreground">
            {[0, 1].map((copy) => (
              <ul
                key={copy}
                className="flex shrink-0 items-center gap-8 pr-8"
                aria-hidden={copy === 1}
              >
                {skills.map((k) => (
                  <li key={k} className="whitespace-nowrap">
                    {k}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      )}

      <Showcase />

      <Section title="What I can build for you" link={{ to: "/services", label: "All services" }}>
        <ul>
          {featuredServices.map((x) => (
            <li key={x.slug} data-row className="row border-b border-border">
              <Link
                to="/services/$slug"
                params={{ slug: x.slug }}
                className="grid items-center gap-1 py-5 md:grid-cols-[1fr_1.4fr_auto] md:gap-6"
              >
                <span className="row-title font-display text-2xl font-bold">{x.name}</span>
                <span className="text-muted-foreground">{x.tagline}</span>
                <ArrowRight
                  className="row-arrow hidden h-5 w-5 text-primary md:block"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      {offers.length > 0 && (
        <Section title="Current offers" link={{ to: "/offers", label: "All offers" }}>
          <div className="grid gap-4 md:grid-cols-3">
            {offers.map((o) => (
              <div key={o.slug} data-card>
                <OfferCard offer={o} highlight={match(o.purpose_keys)} />
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="My own projects" link={{ to: "/projects", label: "All projects" }}>
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((x) => (
            <div key={x.slug} data-card>
              <ProjectCard project={x} highlight={match(x.purpose_keys)} />
            </div>
          ))}
        </div>
      </Section>

      {topAchievements.length > 0 && (
        <Section title="Things I have built" link={{ to: "/achievements", label: "See all" }}>
          <ul className="grid gap-6 md:grid-cols-3">
            {topAchievements.map((a) => (
              <li key={a.title} data-card className="row pt-4">
                <h3 className="text-lg font-bold">{a.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{a.description}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <section className="mx-auto mt-20 max-w-6xl px-4">
        <div data-cta className="rounded-lg bg-foreground p-8 text-background md:p-14">
          <h2 className="text-5xl font-extrabold md:text-7xl">Have something in mind?</h2>
          <p className="mt-3 max-w-lg opacity-80">
            Tell me what you need. Even a rough idea is enough to start.
          </p>
          <Link
            to="/contact"
            data-magnetic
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
  link?: { to: "/services" | "/offers" | "/projects" | "/achievements"; label: string };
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
