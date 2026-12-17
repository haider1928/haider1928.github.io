import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { ClientPortal } from "./portal";

export const Route = createFileRoute("/app")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { buy?: string; package?: string; tab?: string } => ({
    ...(typeof s["buy"] === "string" ? { buy: s["buy"].slice(0, 120) } : {}),
    ...(typeof s["package"] === "string" ? { package: s["package"].slice(0, 80) } : {}),
    ...(typeof s["tab"] === "string" ? { tab: s["tab"].slice(0, 40) } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Client workspace — Haider Mohsin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  ssr: false,
  component: App,
});

function App() {
  const search = Route.useSearch();
  const { pathname } = useLocation();
  if (pathname.startsWith("/app/orders/") || pathname === "/app/assistant") return <Outlet />;
  return <ClientPortal buy={search.buy} packageSlug={search.package} initialTab={search.tab} />;
}
