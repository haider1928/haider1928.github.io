import { createFileRoute } from "@tanstack/react-router";
import { ClientPortal } from "../portal";

export const Route = createFileRoute("/app/orders/$id")({
  head: () => ({
    meta: [{ title: "Order — Haider Mohsin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  ssr: false,
  component: OrderRoute,
});

function OrderRoute() {
  const { id } = Route.useParams();
  return <ClientPortal buy={undefined} packageSlug={undefined} initialTab="orders" orderId={id} />;
}
