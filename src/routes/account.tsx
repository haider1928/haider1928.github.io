import { createFileRoute } from "@tanstack/react-router";
import { Portal } from "./portal";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "My Account — Haider Mohsin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  ssr: false,
  component: Portal,
});
