import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { getGuestOrder } from "@/lib/order.functions";

export const Route = createFileRoute("/order/$id")({
  head: () => ({
    meta: [
      { title: "Review order — Haider Mohsin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  ssr: false,
  component: OrderReview,
});

function OrderReview() {
  const { id } = Route.useParams();
  const loadOrder = useServerFn(getGuestOrder);
  const { data: order } = useSuspenseQuery({
    queryKey: ["guest-order", id],
    queryFn: () => loadOrder({ data: { id } }),
  });

  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-3xl font-bold">Order not found</h1>
        <Link to="/services" className="mt-4 inline-block text-primary underline">
          Browse services
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <p className="eyebrow">Review</p>
      <h1 className="mt-2 text-4xl font-extrabold">{order.service_name}</h1>
      <dl className="surface mt-6 grid gap-4 p-5">
        <div>
          <dt className="text-xs text-muted-foreground">Name</dt>
          <dd className="mt-1 font-medium">{order.contact_name}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">What you need</dt>
          <dd className="mt-1 whitespace-pre-wrap">{order.brief_summary}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Status</dt>
          <dd className="mt-1 font-mono text-sm capitalize">{order.status.replace("_", " ")}</dd>
        </div>
      </dl>
      <div className="mt-6 grid gap-3">
        <p className="text-sm text-muted-foreground">
          Verify your email, then Haider can confirm the scope and payment method. No payment is taken on this page.
        </p>
        <Link
          to="/account"
          className="inline-flex h-11 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground"
        >
          Sign in / verify email
        </Link>
      </div>
    </div>
  );
}
