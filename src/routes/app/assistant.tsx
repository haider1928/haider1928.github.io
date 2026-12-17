import { createFileRoute } from "@tanstack/react-router";
import { ClientPortal } from "../portal";

export const Route = createFileRoute("/app/assistant")({
  head: () => ({
    meta: [
      { title: "Assistant — Haider Mohsin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  ssr: false,
  component: AppAssistant,
});

function AppAssistant() {
  return <ClientPortal buy={undefined} packageSlug={undefined} initialTab="assistant" />;
}
