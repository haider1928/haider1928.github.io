import { createFileRoute } from "@tanstack/react-router";
import { ClientPortal } from "./portal";

export const Route = createFileRoute("/app")({
  validateSearch: (s: Record<string, unknown>): { buy?: string } =>
    typeof s["buy"] === "string" ? { buy: s["buy"].slice(0, 120) } : {},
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
  return <ClientPortal buy={Route.useSearch().buy} />;
}
