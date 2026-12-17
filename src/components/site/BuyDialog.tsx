import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ExternalLink, Linkedin, Mail, MessageCircle, ShoppingBag } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { contentQuery, waLink } from "@/lib/content";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useServerFn } from "@tanstack/react-start";
import { createGuestOrder } from "@/lib/order.functions";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase";

type BuyProps = {
  name: string;
  price: string;
  packageSlug?: string | undefined;
  size?: "sm" | "lg";
  variant?: "primary" | "outline";
  label?: string;
  className?: string;
};

// "Buy" opens an on-page dialog: order through the client portal, or contact directly.
export function BuyButton({
  name,
  price,
  packageSlug,
  size = "sm",
  variant = "outline",
  label = "Buy",
  className = "",
}: BuyProps) {
  const [open, setOpen] = useState(false);
  const base = size === "lg" ? "h-12 px-5 text-sm" : "h-9 px-3 text-xs";
  const look =
    variant === "primary"
      ? "bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
      : "border border-border font-medium hover:border-primary/60";
  return (
    <>
      <button
        type="button"
        onClick={async (e) => {
          e.preventDefault();
          e.stopPropagation();
          const sb = getSupabase();
          const session = sb ? (await sb.auth.getSession()).data.session : null;
          if (session) {
            const params = new URLSearchParams({ buy: name });
            if (packageSlug) params.set("package", packageSlug);
            window.location.href = `/app?${params.toString()}`;
            return;
          }
          setOpen(true);
        }}
        className={`inline-flex items-center justify-center gap-1.5 rounded-md transition-colors ${base} ${look} ${className}`}
      >
        <ShoppingBag className="h-4 w-4" /> {label}
      </button>
      <BuyDialog
        open={open}
        onOpenChange={setOpen}
        name={name}
        price={price}
        packageSlug={packageSlug}
      />
    </>
  );
}

function BuyDialog({
  open,
  onOpenChange,
  name,
  price,
  packageSlug,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  name: string;
  price: string;
  packageSlug?: string | undefined;
}) {
  const { data } = useSuspenseQuery(contentQuery);
  const submitOrder = useServerFn(createGuestOrder);
  const s = data.settings;
  const msg = `Hi Haider, I'd like to order: ${name} (${price}).`;
  const row =
    "flex items-center gap-3 rounded-md border border-border p-3 transition-colors hover:border-primary/60";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [brief, setBrief] = useState("");
  const [links, setLinks] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileError, setTurnstileError] = useState("");
  const [busy, setBusy] = useState(false);
  const idempotencyAttempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const siteKey = (import.meta.env["VITE_TURNSTILE_SITE_KEY"] as string | undefined)?.trim();

  useEffect(() => {
    if (!open || !siteKey || document.querySelector("script[data-turnstile]")) return;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    script.setAttribute("data-turnstile", "true");
    document.head.appendChild(script);
  }, [open]);

  useEffect(() => {
    (window as Window & { onTurnstileOrder?: (token: string) => void }).onTurnstileOrder =
      (token: string) => {
        setTurnstileToken(token);
        setTurnstileError("");
      };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (siteKey && !turnstileToken) {
      setTurnstileError("Complete the security check before continuing.");
      return;
    }
    setBusy(true);
    const payload = {
      name: fullName,
      email,
      serviceName: name,
      packageSlug,
      brief,
      links,
      turnstileToken,
    };
    const fingerprint = JSON.stringify({
      name: payload.name,
      email: payload.email,
      serviceName: payload.serviceName,
      packageSlug: payload.packageSlug,
      brief: payload.brief,
      links: payload.links,
    });
    if (idempotencyAttempt.current?.fingerprint !== fingerprint) {
      idempotencyAttempt.current = { fingerprint, key: crypto.randomUUID() };
    }
    let result;
    try {
      result = await submitOrder({
        data: { ...payload, idempotencyKey: idempotencyAttempt.current.key },
      });
    } catch (error) {
      const raw = error instanceof Error ? error.message : "";
      const message =
        raw.includes("Too small") || raw.includes("brief")
          ? "Tell us a little more about what you need (at least 10 characters)."
          : raw.includes("email")
            ? "Enter a valid email address."
            : raw.includes("name")
              ? "Enter your name."
              : "Please check the details and try again.";
      toast.error(message);
      setTurnstileError(message);
      setBusy(false);
      return;
    }
    setBusy(false);
    if (!result.ok) {
      toast.error(result.message);
      setTurnstileError(result.message);
      return;
    }
    idempotencyAttempt.current = null;
    toast.success("Order saved. Check your email for the review and claim link.");
    onOpenChange(false);
    window.location.href = `/order/${result.id}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="surface max-w-md">
        <DialogHeader>
          <p className="eyebrow">Guest checkout</p>
          <DialogTitle className="text-xl">{name}</DialogTitle>
          <DialogDescription className="font-mono text-sm text-primary">{price}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={submit}>
          <label className="grid gap-1.5 text-sm font-medium">
            Your name
            <input
              className="h-11 rounded-md border border-input bg-background px-3 text-sm font-normal"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Email address
            <input
              className="h-11 rounded-md border border-input bg-background px-3 text-sm font-normal"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            What do you need?
            <textarea
              className="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm font-normal"
              maxLength={2000}
              required
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Reference links (optional)
            <input
              className="h-11 rounded-md border border-input bg-background px-3 text-sm font-normal"
              value={links}
              onChange={(e) => setLinks(e.target.value)}
            />
          </label>
          {siteKey && (
            <div
              className="cf-turnstile"
              data-sitekey={siteKey}
              data-callback="onTurnstileOrder"
            />
          )}
          {!siteKey && (
            <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              Secure checkout is unavailable right now. Please use WhatsApp or email below.
            </p>
          )}
          {turnstileError && (
            <p className="text-sm text-destructive" role="alert">
              {turnstileError}
            </p>
          )}
          <button
            className="h-11 rounded-md bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"
            disabled={busy}
          >
            {busy ? "Saving…" : "Review order"}
          </button>
        </form>
        <p className="text-sm text-muted-foreground">
          You'll verify your email before this order can be claimed.
        </p>
        <div className="grid gap-2">
          {s.whatsapp_number && (
            <a
              href={waLink(s.whatsapp_number, msg)}
              target="_blank"
              rel="noopener noreferrer"
              className={row}
            >
              <MessageCircle className="h-5 w-5 text-primary" />
              <span className="flex-1">
                <span className="block text-sm font-medium">WhatsApp</span>
                <span className="font-mono text-xs text-muted-foreground">
                  +{s.whatsapp_number.replace(/\D/g, "")}
                </span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            </a>
          )}
          {s.email && (
            <a
              href={`mailto:${s.email}?subject=${encodeURIComponent(`Order: ${name}`)}&body=${encodeURIComponent(msg)}`}
              className={row}
            >
              <Mail className="h-5 w-5 text-primary" />
              <span className="flex-1">
                <span className="block text-sm font-medium">Email</span>
                <span className="font-mono text-xs text-muted-foreground">{s.email}</span>
              </span>
            </a>
          )}
          {s.linkedin_url ? (
            <a href={s.linkedin_url} target="_blank" rel="noopener noreferrer" className={row}>
              <Linkedin className="h-5 w-5 text-primary" />
              <span className="flex-1 text-sm font-medium">LinkedIn</span>
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            </a>
          ) : (
            <div
              className="flex items-center gap-3 rounded-md border border-dashed border-border p-3 text-muted-foreground"
              aria-disabled
            >
              <Linkedin className="h-5 w-5" />
              <span className="flex-1">
                <span className="block text-sm font-medium">LinkedIn</span>
                <span className="text-xs">Profile link coming soon</span>
              </span>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 pt-1">
          <Link
            to="/contact"
            onClick={() => onOpenChange(false)}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Or send a detailed request →
          </Link>
          <DialogClose className="h-10 rounded-md border border-border px-4 text-sm font-medium hover:border-primary/60">
            Close
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
