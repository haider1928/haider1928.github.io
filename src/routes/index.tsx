import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, MessagesSquare } from "lucide-react";
import { contentQuery } from "@/lib/content";
import { Showcase } from "@/components/portal/Showcase";
import { useVisitor } from "@/lib/visitor";
import { groupAchievements } from "@/lib/achievements";
import { PHOTO_ALT, PHOTO_PATH, PHOTO_URL } from "@/lib/site";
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
          "A catalog of development, security, AI and teaching services. Pick what you need and tap Buy.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: PHOTO_URL },
      { property: "og:image:alt", content: PHOTO_ALT },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: PHOTO_URL },
    ],
  }),
  component: Home,
});

function Home() {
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
  const ga = groupAchievements(data.achievements);
  const topAchievements = [...ga.hardware, ...ga.live, ...ga.community, ...ga.other].slice(0, 3);

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-end gap-10 px-4 pt-14 md:grid-cols-[1.5fr_1fr] md:pt-24">
        <div>
          <h1 className="text-5xl font-extrabold leading-[0.98] tracking-tight sm:text-6xl lg:text-7xl">
            {s.hero_title.split(" ").map((w, i) => (
              <span key={i}>
                <span className="hero-mask">
                  <span className="hero-word" style={{ "--i": i } as React.CSSProperties}>
                    {w}
                  </span>
                </span>{" "}
              </span>
            ))}
          </h1>
          <p className="hero-follow mt-6 max-w-xl text-lg text-muted-foreground">
            {s.hero_subtitle}
          </p>
          <div className="hero-follow mt-8 flex flex-wrap gap-3">
            <Link
              to="/services"
              className="press nudge inline-flex h-12 items-center gap-2 rounded-md bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Browse services <ArrowRight className="nudge-arrow h-4 w-4" />
            </Link>
            <Link
              to="/contact"
              className="press inline-flex h-12 items-center rounded-md border border-input px-6 font-medium hover:border-primary"
            >
              Start a request
            </Link>
            <Link
              to="/assistant"
              className="press inline-flex h-12 items-center gap-2 rounded-md border border-input px-5 font-medium hover:border-primary"
            >
              <MessagesSquare className="h-4 w-4" aria-hidden /> Ask the AI what you need
            </Link>
          </div>
          <p className="hero-follow mt-6 text-sm text-muted-foreground">
            {s.availability} · {s.location}
          </p>
        </div>
        <div className="hero-photo mx-auto aspect-[4/4.7] w-full max-w-sm overflow-hidden rounded-lg">
          <div className="drift">
            <img
              src={PHOTO_PATH}
              alt={PHOTO_ALT}
              className="aspect-[4/5] w-[106%] max-w-none object-cover"
              width={600}
              height={750}
              fetchPriority="high"
            />
          </div>
        </div>
      </section>

      {skills.length > 0 && (
        <div
          className="ticker mx-auto mt-14 max-w-6xl border-y border-border py-3"
          aria-label="Skills"
        >
          <div className="ticker-track font-mono text-sm text-muted-foreground">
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
            <li key={x.slug} className="row border-b border-border">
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
              <OfferCard key={o.slug} offer={o} highlight={match(o.purpose_keys)} />
            ))}
          </div>
        </Section>
      )}

      <Section title="My own projects" link={{ to: "/projects", label: "All projects" }}>
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((x) => (
            <ProjectCard key={x.slug} project={x} highlight={match(x.purpose_keys)} />
          ))}
        </div>
      </Section>

      {topAchievements.length > 0 && (
        <Section title="Things I have built" link={{ to: "/achievements", label: "See all" }}>
          <ul className="grid gap-6 md:grid-cols-3">
            {topAchievements.map((a) => (
              <li key={a.title} className="row pt-4">
                <h3 className="text-lg font-bold">{a.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{a.description}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <section className="mx-auto mt-20 max-w-6xl px-4">
        <div className="rounded-lg bg-foreground p-8 text-background md:p-14">
          <h2 className="text-3xl font-bold md:text-5xl">Have something in mind?</h2>
          <p className="mt-3 max-w-lg opacity-80">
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
    </>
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
          <h2 className="text-2xl font-bold md:text-3xl">{title}</h2>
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
