import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/cards";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms — Haider Mohsin" },
      { name: "description", content: "Terms for using haidermohsin.com and requesting services." },
      { property: "og:title", content: "Terms of service" },
      { property: "og:description", content: "Terms for requesting services from Haider Mohsin." },
    ],
  }),
  component: () => (
    <>
      <PageHeader eyebrow="Legal" title="Terms" />
      <div className="mx-auto grid max-w-3xl gap-4 px-4 py-12 leading-relaxed text-muted-foreground">
        <p>
          Sending a request doesn't create a contract or payment obligation. Scope, price and
          timeline are agreed in writing before any work starts.
        </p>
        <p>
          Security testing (pentests, scans, recon) only happens on systems you own or are
          authorised to test, with written permission.
        </p>
        <p>Offers may change or end at any time and apply only as described.</p>
        <h2 className="mt-6 text-xl font-bold text-foreground">Refund and revision policy</h2>
        <p>
          The scope and number of revision rounds are written into the accepted project proposal.
          Work starts only after written approval and the agreed deposit or payment milestone.
          Completed and delivered work is not automatically refundable. A refund for an unused
          milestone may be agreed when work is cancelled before that milestone starts.
        </p>
        <p>
          Normal revisions cover corrections within the agreed scope. New features, new pages,
          changed requirements or work outside the approved scope are separately quoted. Security
          testing can only be refunded or rescheduled according to the agreed rules of engagement
          and any third-party costs already incurred.
        </p>
      </div>
    </>
  ),
});
