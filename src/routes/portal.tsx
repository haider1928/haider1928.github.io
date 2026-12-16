import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import { ArrowRight, ExternalLink, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AssistantChat } from "@/components/portal/Assistant";
import { TimelineView } from "@/components/portal/Timeline";
import type { ClientOrderRequest, ClientProject, Order } from "@/lib/portal";
import { submitClientOrderRequest } from "@/lib/portal.functions";
import type { Payment } from "@/lib/payments";
import { getSupabase } from "@/lib/supabase";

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
  "inline-flex h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50";
const quietButton =
  "inline-flex h-10 items-center justify-center rounded-md border border-input px-3 text-sm font-semibold hover:bg-secondary";
const tabs = [
  ["overview", "Overview"],
  ["orders", "Orders"],
  ["roadmap", "Roadmap"],
  ["services", "Plans & services"],
  ["payments", "Payments"],
  ["assistant", "Assistant"],
  ["settings", "Settings"],
] as const;
type PortalTab = (typeof tabs)[number][0];
type PortalPackage = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  final_price_usd: number;
};

export function Portal() {
  return <ClientPortal buy={Route.useSearch().buy} />;
}

export function ClientPortal({ buy }: { buy: string | undefined }) {
  const sb = getSupabase();
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    if (!sb) {
      setSession(null);
      return;
    }

    let active = true;
    void sb.auth.getSession().then(({ data, error }) => {
      if (error) toast.error("Your sign-in status couldn't be checked.");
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

  if (!sb)
    return (
      <p className="mx-auto max-w-md px-4 py-20">
        The client portal isn't connected yet. Please contact Haider for help.
      </p>
    );
  if (session === undefined)
    return (
      <p className="mx-auto max-w-md px-4 py-20" role="status">
        Checking your account…
      </p>
    );
  return session ? <PortalDashboard session={session} buy={buy} /> : <SignIn />;
}

function SignIn() {
  const sb = getSupabase()!;
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<{ error: { message: string } | null }>, ok?: string) {
    setBusy(true);
    const { error } = await action();
    if (error) toast.error(error.message);
    else if (ok) toast.success(ok);
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-4xl font-extrabold">Your workspace</h1>
      <p className="mt-2 text-muted-foreground">
        Sign in to see your orders, project roadmap and payments.
      </p>
      <button
        className={`${quietButton} mt-6 w-full`}
        disabled={busy}
        onClick={() =>
          void run(() =>
            sb.auth.signInWithOAuth({
              provider: "google",
              options: { redirectTo: `${window.location.origin}/app` },
            }),
          )
        }
      >
        Continue with Google
      </button>
      <form
        className="mt-4 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void run(
            () =>
              sb.auth.signInWithOtp({
                email,
                options: { emailRedirectTo: `${window.location.origin}/app` },
              }),
            "Check your email for your sign-in link.",
          );
        }}
      >
        <label className="grid gap-1.5 text-sm font-medium">
          Email address
          <input
            className={input}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <button className={button} disabled={busy}>
          {busy ? "Sending…" : "Email me a sign-in link"}
        </button>
      </form>
    </div>
  );
}

function PortalDashboard({ session, buy }: { session: Session; buy: string | undefined }) {
  const sb = getSupabase()!;
  const queryClient = useQueryClient();
  const userId = session.user.id;
  const email = session.user.email ?? "";
  const [activeTab, setActiveTab] = useState<PortalTab>("overview");

  useEffect(() => {
    if (buy) setActiveTab("services");
  }, [buy]);

  const projects = useQuery({
    queryKey: ["client-projects", userId, email],
    queryFn: async () => {
      const { data, error } = await sb
        .from("client_projects")
        .select("*")
        .ilike("client_email", email.replace(/[\\%_]/g, "\\$&"))
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ClientProject[];
    },
    refetchInterval: 60_000,
  });
  const orders = useQuery({
    queryKey: ["client-orders", userId],
    queryFn: async () => {
      const { error: claimError } = await sb.rpc("claim_guest_orders");
      if (claimError) throw claimError;
      const { data, error } = await sb
        .from("orders")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Order[];
    },
    refetchInterval: 60_000,
  });
  const orderIds = orders.data?.map((order) => order.id) ?? [];
  const payments = useQuery({
    queryKey: ["client-payments", userId, orderIds.join(",")],
    enabled: orders.isSuccess,
    queryFn: async () => {
      if (!orderIds.length) return [];
      const { data, error } = await sb
        .from("payments")
        .select("*")
        .in("order_id", orderIds)
        .order("due_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Payment[];
    },
  });
  const requests = useQuery({
    queryKey: ["client-order-requests", userId, orderIds.join(",")],
    enabled: orders.isSuccess,
    queryFn: async () => {
      if (!orderIds.length) return [];
      const { data, error } = await sb
        .from("client_order_requests")
        .select("*")
        .in("order_id", orderIds)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ClientOrderRequest[];
    },
  });
  const packages = useQuery({
    queryKey: ["client-packages"],
    queryFn: async () => {
      const { data, error } = await sb
        .from("packages")
        .select("id,slug,name,tagline,final_price_usd")
        .eq("active", true)
        .order("sort_order");
      if (error) throw error;
      return (data ?? []) as PortalPackage[];
    },
    staleTime: 60_000,
  });
  const profile = useQuery({
    queryKey: ["client-profile", userId],
    queryFn: async () => {
      const { data, error } = await sb
        .from("profiles")
        .select("full_name")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!email) return;
    const channel = sb
      .channel(`client-roadmap:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "client_projects",
          filter: `client_email=eq.${email.toLowerCase()}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["client-projects", userId, email] });
        },
      )
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [email, queryClient, sb, userId]);

  const fullName = profile.data?.full_name?.trim();
  const firstName = fullName ? fullName.split(/\s+/)[0] : "";
  const displayName = firstName || email;
  const allPayments = payments.data ?? [];
  const duePayments = allPayments.filter((payment) => payment.status === "due");

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 md:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold">Your workspace</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Welcome back, {displayName}. Your work and next steps, all in one place.
          </p>
        </div>
        <button className={quietButton} onClick={() => void sb.auth.signOut()}>
          <LogOut className="mr-2 h-4 w-4" aria-hidden />
          Sign out
        </button>
      </header>

      <div className="mt-8 overflow-x-auto border-b border-border">
        <div className="flex min-w-max gap-1" role="tablist" aria-label="Client workspace">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              id={`portal-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              aria-controls={`portal-panel-${id}`}
              onClick={() => setActiveTab(id)}
              className={`min-h-11 border-b-2 px-3 text-sm font-semibold transition-colors ${
                activeTab === id
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div
        id={`portal-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`portal-tab-${activeTab}`}
        className="pt-8"
      >
        {activeTab === "overview" && (
          <section className="grid gap-10 lg:grid-cols-[1.4fr_0.8fr]">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-2xl font-bold">Projects</h2>
                <button className={quietButton} onClick={() => setActiveTab("roadmap")}>
                  Open roadmap <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                </button>
              </div>
              <ProjectSummary
                projects={projects.data ?? []}
                loading={projects.isLoading}
                error={projects.isError}
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-2xl font-bold">Recent orders</h2>
                <button className={quietButton} onClick={() => setActiveTab("orders")}>
                  View orders <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                </button>
              </div>
              <OrderSummary
                orders={orders.data ?? []}
                loading={orders.isLoading}
                error={orders.isError}
              />
              {duePayments.length > 0 && (
                <button
                  className="mt-5 w-full rounded-md border border-primary/40 bg-primary/5 p-4 text-left hover:border-primary"
                  onClick={() => setActiveTab("payments")}
                >
                  <span className="block font-semibold">
                    {duePayments.length} payment{duePayments.length === 1 ? "" : "s"} ready
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    Review payment details and continue securely.
                  </span>
                </button>
              )}
            </div>
          </section>
        )}

        {activeTab === "orders" && (
          <section>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">Orders</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Requests and confirmed work linked to your account.
                </p>
              </div>
              <Link to="/services" className={button}>
                Browse services
              </Link>
            </div>
            <OrderList
              orders={orders.data ?? []}
              loading={orders.isLoading}
              error={orders.isError}
            />
          </section>
        )}

        {activeTab === "roadmap" && (
          <section>
            <h2 className="text-2xl font-bold">Project roadmap</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Published progress updates appear here as Haider shares them.
            </p>
            <ProjectRoadmaps
              projects={projects.data ?? []}
              loading={projects.isLoading}
              error={projects.isError}
            />
          </section>
        )}

        {activeTab === "services" && (
          <section className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="text-2xl font-bold">Plans & services</h2>
              <p className="mt-2 max-w-prose text-sm text-muted-foreground">
                Request a package change or cancellation for an order. Haider reviews each request
                before any scope, price, payment or order status changes.
              </p>
              {buy && (
                <p className="mt-3 text-sm text-primary">
                  You were looking at {buy}. Choose a package below or browse the full catalog.
                </p>
              )}
              <Link to="/packages" className={`${button} mt-5`}>
                Browse packages <ExternalLink className="ml-2 h-4 w-4" aria-hidden />
              </Link>
            </div>
            <section>
              <h3 className="text-lg font-bold">Your active orders</h3>
              {orders.isError && (
                <p className="mt-4 text-sm text-destructive">Orders couldn't be loaded.</p>
              )}
              {orders.isLoading && (
                <p className="mt-4 text-sm text-muted-foreground">Loading your orders…</p>
              )}
              {requests.isError && (
                <p className="mt-4 text-sm text-destructive">
                  Request tools aren't ready yet. The site owner needs to apply the Batch B Supabase
                  migration.
                </p>
              )}
              {!orders.isLoading && !orders.isError && !orders.data?.length && (
                <p className="mt-4 text-sm text-muted-foreground">
                  You don’t have an order yet. Browse services to get started.
                </p>
              )}
              <div className="mt-4 grid gap-4">
                {(orders.data ?? []).map((order) => (
                  <OrderServiceActions
                    key={order.id}
                    order={order}
                    packages={packages.data ?? []}
                    requests={(requests.data ?? []).filter(
                      (request) => request.order_id === order.id,
                    )}
                    accessToken={session.access_token}
                    requestsUnavailable={requests.isError}
                    onSubmitted={() => {
                      void requests.refetch();
                    }}
                  />
                ))}
              </div>
            </section>
          </section>
        )}

        {activeTab === "payments" && (
          <section>
            <h2 className="text-2xl font-bold">Payments</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Payment status is confirmed by Haider or the payment provider, never by a return link.
            </p>
            <PaymentList
              payments={allPayments}
              loading={orders.isLoading || payments.isLoading}
              error={orders.isError || payments.isError}
            />
          </section>
        )}

        <div hidden={activeTab !== "assistant"}>
          <AssistantChat authenticatedAccessToken={session.access_token} embedded />
        </div>

        {activeTab === "settings" && (
          <ProfileSettings
            userId={userId}
            email={email}
            name={profile.data?.full_name ?? ""}
            loading={profile.isLoading}
            error={profile.isError}
          />
        )}
      </div>
    </main>
  );
}

function ProjectSummary({
  projects,
  loading,
  error,
}: {
  projects: ClientProject[];
  loading: boolean;
  error: boolean;
}) {
  if (loading) return <p className="mt-4 text-sm text-muted-foreground">Loading your projects…</p>;
  if (error) return <p className="mt-4 text-sm text-destructive">Projects couldn't be loaded.</p>;
  if (!projects.length)
    return (
      <p className="mt-4 max-w-md text-sm text-muted-foreground">
        Your project roadmap will appear here after a project is set up.
      </p>
    );
  return (
    <ul className="mt-4 divide-y divide-border border-y border-border">
      {projects.slice(0, 4).map((project) => (
        <li key={project.id} className="flex items-center justify-between gap-4 py-4">
          <div className="min-w-0">
            <h3 className="truncate font-semibold">{project.title}</h3>
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{project.summary}</p>
          </div>
          <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs capitalize">
            {project.status.replace("_", " ")}
          </span>
        </li>
      ))}
    </ul>
  );
}

function OrderSummary({
  orders,
  loading,
  error,
}: {
  orders: Order[];
  loading: boolean;
  error: boolean;
}) {
  if (loading) return <p className="mt-4 text-sm text-muted-foreground">Loading your orders…</p>;
  if (error) return <p className="mt-4 text-sm text-destructive">Orders couldn't be loaded.</p>;
  if (!orders.length)
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        No orders yet.{" "}
        <Link to="/services" className="text-primary underline">
          Browse services
        </Link>
        .
      </p>
    );
  return (
    <ul className="mt-4 divide-y divide-border border-y border-border">
      {orders.slice(0, 4).map((order) => (
        <li key={order.id} className="flex items-center justify-between gap-3 py-3">
          <span className="min-w-0 truncate text-sm font-medium">
            {order.service_name || "Service request"}
          </span>
          <span className="shrink-0 text-xs capitalize text-muted-foreground">
            {order.status.replaceAll("_", " ")}
          </span>
        </li>
      ))}
    </ul>
  );
}

function OrderList({
  orders,
  loading,
  error,
}: {
  orders: Order[];
  loading: boolean;
  error: boolean;
}) {
  if (loading) return <p className="mt-6 text-sm text-muted-foreground">Loading your orders…</p>;
  if (error)
    return (
      <p className="mt-6 text-sm text-destructive">
        Orders couldn't be loaded. Refresh to try again.
      </p>
    );
  if (!orders.length)
    return (
      <p className="mt-6 max-w-lg text-sm text-muted-foreground">
        Your service requests will appear here.{" "}
        <Link to="/services" className="text-primary underline">
          Browse services
        </Link>{" "}
        when you’re ready.
      </p>
    );
  return (
    <ul className="mt-6 grid gap-3">
      {orders.map((order) => (
        <li
          key={order.id}
          className="surface grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-start"
        >
          <div>
            <h3 className="font-semibold">{order.service_name || "Service request"}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Requested {new Date(order.created_at).toLocaleDateString()} ·{" "}
              {order.status.replaceAll("_", " ")}
            </p>
            {(order.brief_summary || order.note) && (
              <p className="mt-3 whitespace-pre-wrap text-sm">
                {order.brief_summary || order.note}
              </p>
            )}
          </div>
          {order.quoted_amount_usd !== null && order.quoted_amount_usd !== undefined && (
            <strong className="text-sm">${Number(order.quoted_amount_usd).toFixed(2)} USD</strong>
          )}
        </li>
      ))}
    </ul>
  );
}

function ProjectRoadmaps({
  projects,
  loading,
  error,
}: {
  projects: ClientProject[];
  loading: boolean;
  error: boolean;
}) {
  if (loading)
    return <p className="mt-6 text-sm text-muted-foreground">Loading published roadmaps…</p>;
  if (error)
    return <p className="mt-6 text-sm text-destructive">Your roadmap couldn't be loaded.</p>;
  if (!projects.length)
    return (
      <p className="mt-6 max-w-lg text-sm text-muted-foreground">
        There’s no roadmap published to your account yet. It will show here when your project is set
        up.
      </p>
    );
  return (
    <div className="mt-6 grid gap-10">
      {projects.map((project) => (
        <article key={project.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold">{project.title}</h3>
              {project.summary && (
                <p className="mt-1 max-w-prose text-sm text-muted-foreground">{project.summary}</p>
              )}
            </div>
            {project.demo_url && /^https?:\/\//.test(project.demo_url) && (
              <a href={project.demo_url} target="_blank" rel="noreferrer" className={quietButton}>
                Open demo <ExternalLink className="ml-2 h-4 w-4" aria-hidden />
              </a>
            )}
          </div>
          <div className="mt-5">
            <TimelineView timeline={project.timeline} />
          </div>
        </article>
      ))}
    </div>
  );
}

function OrderServiceActions({
  order,
  packages,
  requests,
  accessToken,
  requestsUnavailable,
  onSubmitted,
}: {
  order: Order;
  packages: PortalPackage[];
  requests: ClientOrderRequest[];
  accessToken: string;
  requestsUnavailable: boolean;
  onSubmitted: () => void;
}) {
  const [requestedPackageSlug, setRequestedPackageSlug] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const currentRequest = requests.find((request) => request.status === "pending") ?? requests[0];
  const closed = ["cancelled", "delivered"].includes(order.status);

  async function submit(requestType: "change_package" | "cancel") {
    setBusy(true);
    try {
      await submitClientOrderRequest({
        data: {
          accessToken,
          orderId: order.id,
          requestType,
          ...(requestType === "change_package" ? { requestedPackageSlug } : {}),
          message,
        },
      });
      toast.success("Your request is waiting for review.");
      setMessage("");
      setRequestedPackageSlug("");
      onSubmitted();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The request couldn't be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-semibold">{order.service_name || "Service request"}</h4>
          <p className="mt-1 text-xs capitalize text-muted-foreground">
            {order.status.replaceAll("_", " ")}
          </p>
        </div>
        {order.quoted_amount_usd !== null && order.quoted_amount_usd !== undefined && (
          <strong className="text-sm">${Number(order.quoted_amount_usd).toFixed(2)} USD</strong>
        )}
      </div>
      {currentRequest && (
        <div className="mt-4 rounded-md bg-secondary/60 p-3 text-sm">
          <p className="font-semibold">
            {currentRequest.request_type === "cancel" ? "Cancellation" : "Package change"} request ·{" "}
            <span className="capitalize">{currentRequest.status}</span>
          </p>
          {currentRequest.requested_package_slug && (
            <p className="mt-1 text-muted-foreground">
              Requested package:{" "}
              {packages.find((item) => item.slug === currentRequest.requested_package_slug)?.name ??
                currentRequest.requested_package_slug}
            </p>
          )}
          {currentRequest.admin_response && <p className="mt-2">{currentRequest.admin_response}</p>}
          {currentRequest.status === "pending" && (
            <p className="mt-2 text-muted-foreground">
              No changes will be made until Haider reviews it.
            </p>
          )}
        </div>
      )}
      {!closed && currentRequest?.status !== "pending" && !requestsUnavailable && (
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void submit("change_package");
          }}
        >
          <label className="grid gap-1.5 text-sm font-medium">
            Request a package change
            <select
              className={input}
              required
              value={requestedPackageSlug}
              onChange={(event) => setRequestedPackageSlug(event.target.value)}
            >
              <option value="">Choose a package</option>
              {packages
                .filter((item) => item.id !== order.package_id)
                .map((item) => (
                  <option key={item.id} value={item.slug}>
                    {item.name} · ${Number(item.final_price_usd).toFixed(2)} USD
                  </option>
                ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Details (optional)
            <textarea
              className={`${input} min-h-20 py-2`}
              maxLength={1000}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Tell Haider what you’d like to change."
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button className={button} disabled={busy || !requestedPackageSlug}>
              {busy ? "Sending…" : "Request package change"}
            </button>
            <button
              type="button"
              className={quietButton}
              disabled={busy}
              onClick={() => void submit("cancel")}
            >
              Request cancellation
            </button>
          </div>
        </form>
      )}
      {!closed && !currentRequest && requestsUnavailable && (
        <p className="mt-4 text-sm text-muted-foreground">
          Package and cancellation requests are temporarily unavailable.
        </p>
      )}
    </article>
  );
}

function PaymentList({
  payments,
  loading,
  error,
}: {
  payments: Payment[];
  loading: boolean;
  error: boolean;
}) {
  if (loading) return <p className="mt-6 text-sm text-muted-foreground">Loading payment items…</p>;
  if (error) return <p className="mt-6 text-sm text-destructive">Payments couldn't be loaded.</p>;
  if (!payments.length)
    return (
      <p className="mt-6 max-w-lg text-sm text-muted-foreground">
        There are no payment items yet. Haider will add one after confirming your project scope.
      </p>
    );
  return (
    <ul className="mt-6 grid gap-3">
      {payments.map((payment) => (
        <li
          key={payment.id}
          className="surface flex flex-wrap items-start justify-between gap-4 p-4"
        >
          <div>
            <h3 className="font-semibold">{payment.title}</h3>
            {payment.description && (
              <p className="mt-1 max-w-prose text-sm text-muted-foreground">
                {payment.description}
              </p>
            )}
            <p className="mt-2 text-xs capitalize text-muted-foreground">{payment.status}</p>
          </div>
          <div className="text-right">
            <strong className="block">${Number(payment.amount_usd).toFixed(2)} USD</strong>
            {payment.status === "due" && payment.payment_url && (
              <a
                href={payment.payment_url}
                target="_blank"
                rel="noopener noreferrer"
                className={`${button} mt-3`}
              >
                Pay securely <ExternalLink className="ml-2 h-4 w-4" aria-hidden />
              </a>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ProfileSettings({
  userId,
  email,
  name,
  loading,
  error,
}: {
  userId: string;
  email: string;
  name: string;
  loading: boolean;
  error: boolean;
}) {
  const sb = getSupabase()!;
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(name);
  const [busy, setBusy] = useState(false);
  useEffect(() => setFullName(name), [name]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const { error: updateError } = await sb
      .from("profiles")
      .update({ full_name: fullName.trim() })
      .eq("id", userId);
    if (updateError) toast.error("Your profile couldn't be updated.");
    else {
      toast.success("Profile saved.");
      await queryClient.invalidateQueries({ queryKey: ["client-profile", userId] });
    }
    setBusy(false);
  }

  return (
    <section className="max-w-xl">
      <h2 className="text-2xl font-bold">Account settings</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Update how your name appears in the client workspace.
      </p>
      {error && <p className="mt-5 text-sm text-destructive">Your profile couldn't be loaded.</p>}
      {loading ? (
        <p className="mt-5 text-sm text-muted-foreground">Loading account settings…</p>
      ) : (
        <form className="mt-6 grid gap-4" onSubmit={(event) => void save(event)}>
          <label className="grid gap-1.5 text-sm font-medium">
            Full name
            <input
              className={input}
              maxLength={100}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Email
            <input
              className={input}
              type="email"
              value={email}
              readOnly
              aria-describedby="email-note"
            />
          </label>
          <p id="email-note" className="-mt-2 text-xs text-muted-foreground">
            Sign in with a different email to change the account address.
          </p>
          <button className={`${button} w-fit`} disabled={busy || !fullName.trim()}>
            {busy ? "Saving…" : "Save profile"}
          </button>
        </form>
      )}
    </section>
  );
}
