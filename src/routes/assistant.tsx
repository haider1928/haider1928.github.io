import { createFileRoute } from "@tanstack/react-router";
import { AssistantChat } from "@/components/portal/Assistant";

export const Route = createFileRoute("/assistant")({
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
  component: AssistantChat,
});
