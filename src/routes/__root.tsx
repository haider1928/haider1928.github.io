import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { contentQuery } from "@/lib/content";
import { VisitorProvider } from "@/lib/visitor";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { PurposeDialog } from "@/components/site/PurposeDialog";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="relative grid min-h-[70vh] place-items-center overflow-hidden px-4 py-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border"
      />
      <div className="relative max-w-2xl text-center">
        <img
          src="/graphics/states/not-found-404.svg"
          alt=""
          aria-hidden="true"
          className="mx-auto mb-6 h-40 w-56 object-contain"
          width="224"
          height="160"
        />
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
          Route not found
        </p>
        <h1 className="mt-3 text-5xl font-bold tracking-tight md:text-7xl">Oops, you’re lost.</h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-7 text-muted-foreground">
          This address doesn’t lead anywhere in the system. Head back to the homepage and start
          again.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            to="/"
            className="press inline-flex h-11 items-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            Back to homepage
          </Link>
          <Link
            to="/services"
            className="inline-flex items-center rounded-md border border-border px-4 py-2 text-sm"
          >
            Browse services
          </Link>
          <Link
            to="/assistant"
            search={{ service: undefined }}
            className="inline-flex items-center rounded-md border border-border px-4 py-2 text-sm"
          >
            Ask the AI
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <img
          src="/graphics/states/error.svg"
          alt=""
          aria-hidden="true"
          className="mx-auto mb-5 h-32 w-48 object-contain"
          width="192"
          height="128"
        />
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery),
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Haider Mohsin — Developer & Security Practitioner" },
      {
        name: "description",
        content:
          "Web development, pentesting, AI agents, automation and Python teaching by Haider Mohsin, Lahore.",
      },
      { name: "author", content: "Haider Mohsin" },
      { name: "theme-color", content: "#14171c" },
      { name: "referrer", content: "strict-origin-when-cross-origin" },
      { property: "og:site_name", content: "Haider Mohsin" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://haidermohsin.com/graphics/brand/og-image.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://haidermohsin.com/graphics/brand/og-image.png" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/graphics/brand/favicon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/graphics/brand/favicon-180.png", sizes: "180x180" },
      {
        rel: "preload",
        href: "/fonts/big-shoulders-display.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Person",
          name: "Haider Mohsin",
          url: "https://haidermohsin.com",
          email: "hello@haidermohsin.com",
          jobTitle: "Developer and Cybersecurity Practitioner",
          address: { "@type": "PostalAddress", addressLocality: "Lahore", addressCountry: "PK" },
          sameAs: ["https://github.com/haider1928"],
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useLocation({ select: (location) => location.pathname });
  const isWorkspace = ["/app", "/portal", "/admin"].some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <VisitorProvider>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
        >
          Skip to content
        </a>
        {!isWorkspace && <SiteHeader />}
        <main id="main" className={isWorkspace ? "min-h-0" : "min-h-[70vh]"}>
          <Outlet />
        </main>
        {!isWorkspace && <SiteFooter />}
        {!isWorkspace && <PurposeDialog />}
        <Toaster />
      </VisitorProvider>
    </QueryClientProvider>
  );
}
