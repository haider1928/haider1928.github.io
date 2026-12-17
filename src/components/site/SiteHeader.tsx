import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { BrandMark } from "./BrandMark";
import { getSupabase } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";

const nav = [
  { to: "/services", label: "Services" },
  { to: "/packages", label: "Packages" },
  { to: "/projects", label: "Projects" },
  { to: "/offers", label: "Offers" },
  { to: "/assistant", label: "Ask AI" },
  { to: "/achievements", label: "Achievements" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const sb = getSupabase();
  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, [sb]);
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background [view-transition-name:site-header]">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link
          to="/"
          className="flex items-center gap-2 text-base font-bold tracking-tight"
          aria-label="Haider Mohsin, home"
        >
          <img
            src="/graphics/brand/logo-horizontal.svg"
            alt="Haider Mohsin"
            className="h-8 w-auto"
            width="176"
            height="32"
          />
        </Link>
        <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Main">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to === "/assistant" && session ? "/app/assistant" : n.to}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{
                className: "rounded-md px-3 py-2 text-sm text-foreground bg-secondary",
              }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            to="/app"
            className="press inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            {session ? "My Account" : "Sign in / Create account"}
          </Link>
          <button
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-border px-4 py-3 lg:hidden" aria-label="Mobile">
          <div className="grid gap-1">
            {nav.map((n) => (
              <Link
                key={n.to}
                to={n.to === "/assistant" && session ? "/app/assistant" : n.to}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-3 text-base hover:bg-secondary"
              >
                {n.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
