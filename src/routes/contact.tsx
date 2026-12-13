import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, Bot, Check, Copy, Mail, Phone } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/site/cards";
import { contentQuery } from "@/lib/content";
import { toast } from "sonner";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Haider Mohsin" },
      {
        name: "description",
        content: "Call, email, or ask the AI assistant about services and pricing.",
      },
      { property: "og:title", content: "Contact Haider Mohsin" },
      {
        property: "og:description",
        content: "Three direct ways to get the right answer and start a project.",
      },
    ],
  }),
  component: Contact,
});

function Contact() {
  const { data } = useSuspenseQuery(contentQuery);
  const [copied, setCopied] = useState<"phone" | "email" | null>(null);
  const phone = data.settings.whatsapp_number.replace(/\D/g, "");
  const formattedPhone = phone.replace(/^(\d{2})(\d{3})(\d+)$/, "+$1 $2 $3");

  async function copy(value: string, type: "phone" | "email") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(type);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      toast.error("Clipboard access isn't available. You can select and copy the address.");
    }
  }

  return (
    <>
      <PageHeader eyebrow="Contact" title="Start with a real conversation">
        Pick the route that suits you. If the idea is still rough, the assistant can help shape it.
      </PageHeader>

      <section
        aria-label="Ways to contact Haider"
        className="mx-auto grid max-w-6xl gap-4 px-4 pb-14 pt-6 md:grid-cols-2"
      >
        <article className="surface relative flex min-h-72 flex-col overflow-hidden border-primary/40 bg-primary/5 p-6 md:col-span-2 md:min-h-80 md:p-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-14 h-64 w-64 rounded-full border border-primary/15"
          />
          <div className="relative flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="relative mt-8 font-mono text-xs uppercase tracking-[0.16em] text-primary">
            The quickest place to start
          </p>
          <h2 className="relative mt-2 max-w-2xl font-display text-4xl font-extrabold md:text-6xl">
            Bring the rough idea. Leave with a next step.
          </h2>
          <p className="relative mt-3 max-w-xl text-sm leading-6 text-muted-foreground md:text-base">
            The assistant can find a fitting service, help draft a request, and answer questions
            about pricing. AI replies instantly; I follow up personally by phone or email.
          </p>
          <Link
            to="/assistant"
            search={{ service: undefined }}
            className="press relative mt-7 inline-flex h-12 w-fit items-center gap-2 rounded-md bg-primary px-5 font-semibold text-primary-foreground"
          >
            Ask the AI <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </article>

        <ContactCard
          icon={<Phone className="h-5 w-5" aria-hidden="true" />}
          label="Call or text"
          value={formattedPhone}
          href={`tel:+${phone}`}
          onCopy={() => void copy(`+${phone}`, "phone")}
          copied={copied === "phone"}
        />
        <ContactCard
          icon={<Mail className="h-5 w-5" aria-hidden="true" />}
          label="Email"
          value={data.settings.email}
          href={`mailto:${data.settings.email}`}
          onCopy={() => void copy(data.settings.email, "email")}
          copied={copied === "email"}
        />
      </section>
    </>
  );
}

function ContactCard({
  icon,
  label,
  value,
  href,
  onCopy,
  copied,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  href: string;
  onCopy: () => void;
  copied: boolean;
}) {
  return (
    <article className="surface flex min-h-52 flex-col justify-between p-6 md:p-7">
      <div>
        <div className="grid h-10 w-10 place-items-center rounded-md bg-secondary text-primary">
          {icon}
        </div>
        <h2 className="mt-5 text-xl font-semibold">{label}</h2>
        <a
          href={href}
          className="mt-1 inline-block break-all text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
        >
          {value}
        </a>
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="mt-6 inline-flex min-h-10 w-fit items-center gap-2 rounded-md border border-border px-3 text-sm font-medium hover:border-primary/60"
      >
        {copied ? (
          <>
            <Check className="h-4 w-4 text-primary" aria-hidden="true" />
            Copied
          </>
        ) : (
          <>
            <Copy className="h-4 w-4" aria-hidden="true" />
            Tap to copy
          </>
        )}
      </button>
    </article>
  );
}
