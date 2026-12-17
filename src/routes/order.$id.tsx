import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { getGuestOrder } from "@/lib/order.functions";
import { getSupabase } from "@/lib/supabase";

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
  const sb = getSupabase();
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    if (!sb) {
      setSession(null);
      return;
    }
    let active = true;
    void sb.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session);
    });
    const { data } = sb.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [sb]);

  const {
    data: order,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["guest-order", id, session?.access_token],
    enabled: Boolean(session?.access_token),
    queryFn: async () => {
      if (!session?.access_token || !sb) return null;
      const { error } = await sb.rpc("claim_guest_orders");
      if (error) throw error;
      return loadOrder({ data: { id, accessToken: session.access_token } });
    },
  });

  if (session === undefined || isLoading) {
    return (
      <p className="mx-auto max-w-xl px-4 py-16 text-sm text-muted-foreground">
        Loading your order…
      </p>
    );
  }
  if (!session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-3xl font-bold">Sign in to view this order</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Orders are visible only to the client account they belong to.
        </p>
        <Link
          to="/app"
          className="mt-4 inline-flex h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          Sign in to your portal
        </Link>
      </div>
    );
  }
  if (isError) {
    return (
      <p className="mx-auto max-w-xl px-4 py-16 text-sm text-destructive">
        This order couldn't be loaded.
      </p>
    );
  }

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
        {order.quoted_amount_usd !== null && (
          <div>
            <dt className="text-xs text-muted-foreground">Package list price</dt>
            <dd className="mt-1 font-semibold">
              ${Number(order.quoted_amount_usd).toFixed(2)} USD
            </dd>
            <p className="mt-1 text-xs text-muted-foreground">
              This is not a payment request. Final scope and payment are confirmed after review.
            </p>
          </div>
        )}
        <div>
          <dt className="text-xs text-muted-foreground">Status</dt>
          <dd className="mt-1 font-mono text-sm capitalize">{order.status.replace("_", " ")}</dd>
        </div>
      </dl>
      <div className="mt-6 grid gap-3">
        <p className="text-sm text-muted-foreground">
          Verify your email, then Haider can confirm the scope and payment method. No payment is
          taken on this page.
        </p>
        <Link
          to="/app"
          className="inline-flex h-11 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground"
        >
          Sign in / verify email
        </Link>
      </div>
      {!!order.payments.length && (
        <section className="surface mt-8 grid gap-3 p-5">
          <h2 className="text-lg font-bold">Payments</h2>
          {order.payments.map((payment) => (
            <article
              key={payment.id}
              className="border-t border-border pt-3 first:border-t-0 first:pt-0"
            >
              <div className="flex justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{payment.title}</h3>
                  {payment.description && (
                    <p className="text-sm text-muted-foreground">{payment.description}</p>
                  )}
                </div>
                <strong>${Number(payment.amount_usd).toFixed(2)} USD</strong>
              </div>
              {payment.status === "due" && payment.payment_url ? (
                <a
                  href={payment.payment_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
                >
                  Pay securely
                </a>
              ) : (
                <p className="mt-2 font-mono text-xs capitalize text-muted-foreground">
                  {payment.status}
                </p>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
