import { Link, useLocation } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { BrandMark } from "./BrandMark";
import { getSupabase } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";

const primaryNav = [
  { to: "/services", label: "Services" },
  { to: "/projects", label: "Work" },
  { to: "/packages", label: "Pricing" },
  { to: "/about", label: "About" },
] as const;

const secondaryNav = [
  { to: "/offers", label: "Offers" },
  { to: "/achievements", label: "Achievements" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const isHome = useLocation({ select: (location) => location.pathname === "/" });
  const sb = getSupabase();
  const assistantTo = session ? "/app/assistant" : "/assistant";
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
          {primaryNav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{
                className: "rounded-md px-3 py-2 text-sm text-foreground bg-secondary",
              }}
            >
              {n.label}
            </Link>
          ))}
          <details className="site-more relative">
            <summary className="cursor-pointer list-none rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
              More
            </summary>
            <div className="site-more__menu absolute right-0 top-full z-50 mt-2 grid min-w-48 gap-1 rounded-md border border-border bg-card p-2 shadow-lg">
              {secondaryNav.map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  className="rounded px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  {n.label}
                </Link>
              ))}
              <Link
                to={assistantTo}
                className="rounded px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                AI advisor
              </Link>
              <Link
                to="/app"
                className="rounded px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                {session ? "My account" : "Client portal"}
              </Link>
            </div>
          </details>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            to="/contact"
            className={`press h-10 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground ${
              isHome ? "hidden lg:inline-flex" : "inline-flex"
            }`}
          >
            Start a project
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
            {primaryNav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-3 text-base hover:bg-secondary"
              >
                {n.label}
              </Link>
            ))}
            <details className="site-more">
              <summary className="cursor-pointer list-none rounded-md px-3 py-3 text-base hover:bg-secondary">
                More
              </summary>
              <div className="grid gap-1 border-l border-border py-1 pl-3">
                {secondaryNav.map((n) => (
                  <Link
                    key={n.to}
                    to={n.to}
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    {n.label}
                  </Link>
                ))}
                <Link
                  to={assistantTo}
                  onClick={() => setOpen(false)}
                  className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  AI advisor
                </Link>
                <Link
                  to="/app"
                  onClick={() => setOpen(false)}
                  className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  {session ? "My account" : "Client portal"}
                </Link>
              </div>
            </details>
          </div>
        </nav>
      )}
    </header>
  );
}
