import { useEffect, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { contentQuery } from "@/lib/content";
import { submitRequest } from "@/lib/submit.functions";
import { getSupabase } from "@/lib/supabase";
import type { User } from "@supabase/supabase-js";

const lanes = [
  {
    value: "software",
    label: "Custom software & web apps",
    categories: ["business-websites", "development"],
  },
  {
    value: "ai",
    label: "Custom AI systems & automation",
    categories: ["ai-automation"],
  },
  {
    value: "security",
    label: "Pentesting & security reviews",
    categories: ["security"],
  },
] as const;

type ReplyMethod = "email" | "whatsapp";

export function ProjectBriefForm() {
  const { data } = useSuspenseQuery(contentQuery);
  const [name, setName] = useState("");
  const [replyMethod, setReplyMethod] = useState<ReplyMethod>("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [serviceLane, setServiceLane] = useState("");
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const [timeline, setTimeline] = useState("");
  const [authorizationConfirmed, setAuthorizationConfirmed] = useState(false);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;

    function fillProfile(user: User | null) {
      if (!user) return;
      const metadata = user.user_metadata;
      const profileName =
        (typeof metadata["full_name"] === "string" && metadata["full_name"]) ||
        (typeof metadata["name"] === "string" && metadata["name"]) ||
        "";
      const profilePhone =
        (typeof metadata["phone"] === "string" && metadata["phone"]) ||
        (typeof metadata["phone_number"] === "string" && metadata["phone_number"]) ||
        "";
      setName((current) => current || profileName);
      setEmail((current) => current || user.email || "");
      setPhone((current) => current || profilePhone);
    }

    void sb.auth.getSession().then(({ data: sessionData }) => {
      fillProfile(sessionData.session?.user ?? null);
    });
    const { data: auth } = sb.auth.onAuthStateChange((_event, session) => {
      fillProfile(session?.user ?? null);
    });
    return () => auth.subscription.unsubscribe();
  }, []);

  const selectedLane = lanes.find((lane) => lane.value === serviceLane);
  const isSecurityReview = serviceLane === "security";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const selectedServices = selectedLane
        ? data.services
            .filter((service) =>
              selectedLane.categories.some((category) => category === service.category_slug),
            )
            .map((service) => service.slug)
            .slice(0, 12)
        : [];
      const result = await submitRequest({
        data: {
          purpose: "business",
          name: name.trim(),
          email: replyMethod === "email" ? email.trim() : "",
          phone: replyMethod === "whatsapp" ? phone.trim() : "",
          services: selectedServices,
          answers: {
            service_lane: selectedLane?.label ?? "",
            message: description.trim(),
            budget,
            timeline,
            reply_method: replyMethod,
            authorization_confirmed: isSecurityReview ? "yes" : "not-applicable",
          },
          emailRequired: replyMethod === "email",
          securityReview: isSecurityReview,
          authorizationConfirmed,
          website,
          sourcePath: typeof window === "undefined" ? "/contact" : window.location.pathname,
        },
      });

      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSubmitted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The request couldn't be submitted.");
    } finally {
      setBusy(false);
    }
  }

  if (submitted) {
    return (
      <section className="surface p-6 md:p-9" aria-live="polite">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-primary">Brief received</p>
        <h2 className="mt-3 font-display text-4xl font-extrabold">Thanks, {name}.</h2>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Your project brief was saved. I’ll follow up by{" "}
          {replyMethod === "email" ? "email" : "WhatsApp"}.
        </p>
      </section>
    );
  }

  return (
    <section className="surface p-5 md:p-8">
      <div className="mb-6">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-primary">
          A few useful details
        </p>
        <h2 className="mt-2 font-display text-4xl font-extrabold md:text-5xl">
          What are you looking to build?
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          No account needed. Share a short brief and I’ll reply personally. Please don’t include
          passwords, secrets, or real customer or patient information.
        </p>
      </div>

      <form className="grid gap-5" onSubmit={(event) => void submit(event)}>
        <label className="grid gap-1.5 text-sm font-medium">
          Your name
          <input
            autoComplete="name"
            className="h-11 rounded-md border border-input bg-background px-3"
            maxLength={100}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>

        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">How should I reply?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(["email", "whatsapp"] as const).map((method) => (
              <label
                key={method}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm ${
                  replyMethod === method ? "border-primary bg-primary/5" : "border-border"
                }`}
              >
                <input
                  type="radio"
                  name="reply-method"
                  value={method}
                  checked={replyMethod === method}
                  onChange={() => setReplyMethod(method)}
                  className="accent-primary"
                />
                {method === "email" ? "Email" : "WhatsApp"}
              </label>
            ))}
          </div>
        </fieldset>

        {replyMethod === "email" ? (
          <label className="grid gap-1.5 text-sm font-medium">
            Email address
            <input
              autoComplete="email"
              className="h-11 rounded-md border border-input bg-background px-3"
              maxLength={200}
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
        ) : (
          <label className="grid gap-1.5 text-sm font-medium">
            WhatsApp number
            <input
              autoComplete="tel"
              className="h-11 rounded-md border border-input bg-background px-3"
              maxLength={30}
              pattern="[+0-9 ()-]*"
              required
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
        )}

        <label className="grid gap-1.5 text-sm font-medium">
          What kind of help do you need?
          <select
            className="h-11 rounded-md border border-input bg-background px-3"
            required
            value={serviceLane}
            onChange={(event) => setServiceLane(event.target.value)}
          >
            <option value="" disabled>
              Choose a service lane
            </option>
            {lanes.map((lane) => (
              <option key={lane.value} value={lane.value}>
                {lane.label}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1.5 text-sm font-medium">
          Tell me a little about the project
          <textarea
            className="min-h-32 resize-y rounded-md border border-input bg-background px-3 py-2.5"
            maxLength={4000}
            required
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">
            Rough budget (USD equivalent){" "}
            <span className="font-normal text-muted-foreground">Optional</span>
            <select
              className="h-11 rounded-md border border-input bg-background px-3"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
            >
              <option value="">Not sure yet</option>
              <option>Under $1,000</option>
              <option>$1,000–$5,000</option>
              <option>$5,000–$15,000</option>
              <option>$15,000+</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Timeline <span className="font-normal text-muted-foreground">Optional</span>
            <select
              className="h-11 rounded-md border border-input bg-background px-3"
              value={timeline}
              onChange={(event) => setTimeline(event.target.value)}
            >
              <option value="">Flexible / not sure</option>
              <option>As soon as practical</option>
              <option>Within a month</option>
              <option>1–3 months</option>
              <option>More than 3 months</option>
            </select>
          </label>
        </div>

        {isSecurityReview && (
          <label className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/5 p-3 text-sm">
            <input
              type="checkbox"
              className="mt-1 accent-primary"
              required
              checked={authorizationConfirmed}
              onChange={(event) => setAuthorizationConfirmed(event.target.checked)}
            />
            <span>
              I own the system or have written authorization to request a security review. No
              testing will be performed without a separately agreed scope.
            </span>
          </label>
        )}

        <label className="sr-only" aria-hidden="true">
          Leave this field empty
          <input
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive/40 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <button
          className="press inline-flex h-12 items-center justify-center rounded-md bg-primary px-5 font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
          disabled={busy}
          type="submit"
        >
          {busy ? "Sending brief…" : "Send project brief"}
        </button>
      </form>
    </section>
  );
}
