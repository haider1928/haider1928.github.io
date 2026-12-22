import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Check, Copy, Mail, Phone } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/site/cards";
import { contentQuery } from "@/lib/content";
import { toast } from "sonner";
import { ProjectBriefForm } from "@/components/site/ProjectBriefForm";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Start a project — Haider Mohsin" },
      {
        name: "description",
        content: "Send a short project brief and choose how Haider should reply.",
      },
      { property: "og:title", content: "Start a project with Haider Mohsin" },
      {
        property: "og:description",
        content: "Share your goals, choose a service lane, and get a personal follow-up.",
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
      <PageHeader eyebrow="Start a project" title="A clear first step, no account required">
        Send a short brief and I’ll follow up through the channel you choose. Budget and timing can
        wait until we’ve agreed on the scope.
      </PageHeader>

      <section
        aria-label="Ways to contact Haider"
        className="mx-auto grid max-w-6xl gap-4 px-4 pb-14 pt-6 md:grid-cols-2"
      >
        <div className="md:col-span-2">
          <ProjectBriefForm />
        </div>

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
