import { createFileRoute } from "@tanstack/react-router";
import { AssistantChat } from "@/components/portal/Assistant";

export const Route = createFileRoute("/assistant")({
  validateSearch: (search: Record<string, unknown>) => ({
    service: typeof search["service"] === "string" ? search["service"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Ask the AI — Haider Mohsin" },
      {
        name: "description",
        content:
          "Describe your business or idea and get service suggestions with reference photos.",
      },
    ],
  }),
  component: AssistantPage,
});

function AssistantPage() {
  const serviceSlug = Route.useSearch()["service"];
  return <AssistantChat {...(serviceSlug ? { serviceSlug } : {})} />;
}
