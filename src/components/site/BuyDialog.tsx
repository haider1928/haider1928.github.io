import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ExternalLink, Linkedin, Mail, MessageCircle, ShoppingBag } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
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

type BuyProps = {
  name: string;
  price: string;
  fiverrUrl?: string | null | undefined;
  size?: "sm" | "lg";
  variant?: "primary" | "outline";
  label?: string;
  className?: string;
};

// "Buy" opens an on-page dialog: order through the client portal, or contact directly.
export function BuyButton({
  name,
  price,
  fiverrUrl,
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
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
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
        fiverrUrl={fiverrUrl}
      />
    </>
  );
}

function BuyDialog({
  open,
  onOpenChange,
  name,
  price,
  fiverrUrl,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  name: string;
  price: string;
  fiverrUrl?: string | null | undefined;
}) {
  const { data } = useSuspenseQuery(contentQuery);
  const submitOrder = useServerFn(createGuestOrder);
  const s = data.settings;
  const fiverr = fiverrUrl || s.fiverr_url;
  const msg = `Hi Haider, I'd like to order: ${name} (${price}).`;
  const row =
    "flex items-center gap-3 rounded-md border border-border p-3 transition-colors hover:border-primary/60";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [brief, setBrief] = useState("");
  const [links, setLinks] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const siteKey = import.meta.env["VITE_TURNSTILE_SITE_KEY"] as string | undefined;
    if (!open || !siteKey || document.querySelector("script[data-turnstile]")) return;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    script.setAttribute("data-turnstile", "true");
    document.head.appendChild(script);
  }, [open]);

  useEffect(() => {
    (window as Window & { onTurnstileOrder?: (token: string) => void }).onTurnstileOrder = setTurnstileToken;
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = await submitOrder({
      data: { name: fullName, email, serviceName: name, brief, links, turnstileToken },
    });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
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
          <input
            className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            placeholder="Your name"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <input
            className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            placeholder="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <textarea
            className="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder="What do you need?"
            maxLength={2000}
            required
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
          />
          <input
            className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            placeholder="Optional reference links"
            value={links}
            onChange={(e) => setLinks(e.target.value)}
          />
          {import.meta.env["VITE_TURNSTILE_SITE_KEY"] && (
            <div
              className="cf-turnstile"
              data-sitekey={import.meta.env["VITE_TURNSTILE_SITE_KEY"] as string}
              data-callback="onTurnstileOrder"
            />
          )}
          <button
            className="h-11 rounded-md bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"
            disabled={busy}
          >
            {busy ? "Saving…" : "Review order"}
          </button>
        </form>
        <p className="text-sm text-muted-foreground">You'll verify your email before this order can be claimed.</p>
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
          {fiverr && (
            <a href={fiverr} target="_blank" rel="noopener noreferrer" className={row}>
              <ShoppingBag className="h-5 w-5 text-primary" />
              <span className="flex-1 text-sm font-medium">Order on Fiverr</span>
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            </a>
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
