import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { TimelineView } from "@/components/portal/Timeline";
import { contentQuery } from "@/lib/content";
import type { ClientProject, Order } from "@/lib/portal";
import { getSupabase } from "@/lib/supabase";
import type { Payment } from "@/lib/payments";

export const Route = createFileRoute("/portal")({
  validateSearch: (s: Record<string, unknown>): { buy?: string } =>
    typeof s["buy"] === "string" ? { buy: s["buy"].slice(0, 120) } : {},
  head: () => ({
    meta: [
      { title: "Client portal — Haider Mohsin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  ssr: false,
  component: Portal,
});

const input = "h-11 w-full rounded-md border border-input bg-card px-3 text-sm";
const button =
  "h-11 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50";

export function Portal() {
  const sb = getSupabase();
  // undefined = still checking. The session is kept in the browser, so clients stay signed in.
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    if (!sb) return setSession(null);
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) void sb.rpc("claim_guest_orders");
    });
    const { data } = sb.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (s) void sb.rpc("claim_guest_orders");
    });
    return () => data.subscription.unsubscribe();
  }, [sb]);
  if (!sb)
    return <p className="mx-auto max-w-md px-4 py-20">The client portal isn't connected yet.</p>;
  if (session === undefined) return <p className="mx-auto max-w-md px-4 py-20">Loading…</p>;
  return session ? <Dashboard email={session.user.email ?? ""} /> : <SignIn />;
}

function SignIn() {
  const sb = getSupabase()!;
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const back = () => `${window.location.origin}/account`;

  async function run(action: () => Promise<{ error: { message: string } | null }>, ok?: string) {
    setBusy(true);
    const { error } = await action();
    if (error) toast.error(error.message);
    else if (ok) toast.success(ok);
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-4xl font-extrabold">Client portal</h1>
      <p className="mt-2 text-muted-foreground">Follow your project and order services.</p>
      <button
        className="mt-6 h-11 w-full rounded-md border border-input bg-card text-sm font-semibold"
        disabled={busy}
        onClick={() =>
          run(() =>
            sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } }),
          )
        }
      >
        Continue with Google
      </button>
      <form
        className="mt-4 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () => sb.auth.signInWithOtp({ email, options: { emailRedirectTo: back() } }),
            "Check your email for your sign-in link.",
          );
        }}
      >
        <input
          className={input}
          type="email"
          placeholder="Email"
          aria-label="Email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className={button} disabled={busy}>
          Email me a sign-in link
        </button>
      </form>
    </div>
  );
}

function Dashboard({ email }: { email: string }) {
  const sb = getSupabase()!;
  const { buy } = Route.useSearch();
  const { data: content } = useSuspenseQuery(contentQuery);
  const [service, setService] = useState(buy ?? "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const projects = useQuery({
    queryKey: ["my-projects", email],
    queryFn: async () => {
      // Filter by email too, so an admin sees only their own here.
      const { data, error } = await sb
        .from("client_projects")
        .select("*")
        .ilike("client_email", email.replace(/[\\%_]/g, "\\$&"));
      if (error) throw error;
      return data as ClientProject[];
    },
    refetchInterval: 60_000,
  });
  const orders = useQuery({
    queryKey: ["my-orders", email],
    queryFn: async () => {
      const { data, error } = await sb
        .from("orders")
        .select("*")
        .eq("email", email)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Order[];
    },
  });
  const payments = useQuery({
    queryKey: ["my-payments", email],
    queryFn: async () => {
      const { data, error } = await sb
        .from("payments")
        .select("*")
        .order("due_order", { ascending: true });
      if (error) throw error;
      return data as Payment[];
    },
  });
  const names = content.services.map((s) => s.name);
  if (buy && !names.includes(buy)) names.unshift(buy);
  const payment = content.settings["payment_instructions"];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl font-extrabold">Your projects</h1>
          <p className="mt-1 text-sm text-muted-foreground">{email}</p>
        </div>
        <button
          className="text-sm font-medium text-primary hover:underline"
          onClick={() => sb.auth.signOut()}
        >
          Sign out
        </button>
      </div>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div className="grid content-start gap-10">
          {projects.isLoading && <p>Loading…</p>}
          {projects.isError && <p>Your projects couldn't be loaded. Please try again later.</p>}
          {projects.data?.length === 0 && (
            <p className="text-muted-foreground">No project yet. Order a service to get started.</p>
          )}
          {projects.data?.map((p) => (
            <article key={p.id}>
              <h2 className="text-2xl font-bold">{p.title}</h2>
              <p className="mb-4 text-muted-foreground">{p.summary}</p>
              {p.demo_url && /^https?:\/\//.test(p.demo_url) && (
                <a
                  href={p.demo_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mb-4 inline-block font-semibold text-primary hover:underline"
                >
                  Open the current demo
                </a>
              )}
              <TimelineView timeline={p.timeline} />
            </article>
          ))}
        </div>
        <aside className="grid content-start gap-6">
          <form
            className="surface grid gap-3 p-5"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              const { error } = await sb.from("orders").insert({ service_name: service, note });
              if (error) toast.error("Your order couldn't be saved. Please message me instead.");
              else {
                toast.success("Order received. I'll reply with a quote.");
                setNote("");
                void orders.refetch();
              }
              setBusy(false);
            }}
          >
            <h2 className="text-lg font-bold">Order a service</h2>
            <select
              className={input}
              aria-label="Service"
              required
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              <option value="">Choose a service</option>
              {names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <textarea
              className={`${input} h-24 py-2`}
              maxLength={2000}
              placeholder="What do you need?"
              aria-label="Details"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <button className={button} disabled={busy}>
              Place order
            </button>
            <p className="text-sm text-muted-foreground">
              Nothing is charged here. I confirm the price with you first.
            </p>
            {payment && <p className="whitespace-pre-line text-sm">{payment}</p>}
          </form>
          {!!orders.data?.length && (
            <ul className="grid gap-2">
              {orders.data.map((o) => (
                <li key={o.id} className="surface flex justify-between gap-3 p-3 text-sm">
                  <span>{o.service_name}</span>
                  <span className="font-semibold">{o.status}</span>
                </li>
              ))}
            </ul>
          )}
          {!!payments.data?.length && (
            <section className="surface grid gap-2 p-5">
              <h2 className="text-lg font-bold">Payments</h2>
              {payments.data.map((payment) => (
                <article
                  key={payment.id}
                  className="border-t border-border pt-3 first:border-t-0 first:pt-0"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{payment.title}</h3>
                      {payment.description && (
                        <p className="text-sm text-muted-foreground">{payment.description}</p>
                      )}
                    </div>
                    <strong className="shrink-0">
                      ${Number(payment.amount_usd).toFixed(2)} USD
                    </strong>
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
        </aside>
      </div>
    </div>
  );
}
