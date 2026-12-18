import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowRight,
  CreditCard,
  ExternalLink,
  Home,
  MailCheck,
  MessageSquare,
  PackageOpen,
  ShoppingBag,
  Settings,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { BrandMark } from "@/components/site/BrandMark";
import { PersistentAssistantChat } from "@/components/portal/Assistant";
import { PortalTransition, type PortalIntroKind } from "@/components/portal/PortalTransition";
import { WorkspaceShell, type WorkspaceNavItem } from "@/components/portal/WorkspaceShell";
import { TimelineView } from "@/components/portal/Timeline";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ClientOrderRequest, ClientProject, Order } from "@/lib/portal";
import { visiblePaymentsForOrders } from "@/lib/orders.domain";
import type { Payment } from "@/lib/payments";
import { getSupabase } from "@/lib/supabase";
import { useServerFn } from "@tanstack/react-start";
import { createAuthenticatedOrder } from "@/lib/order.functions";
import { contentQuery } from "@/lib/content";
import { OrderCenteredClientPortal } from "@/components/portal/OrderCenteredClientPortal";

export const Route = createFileRoute("/portal")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { buy?: string; package?: string; tab?: string } => ({
    ...(typeof s["buy"] === "string" ? { buy: s["buy"].slice(0, 120) } : {}),
    ...(typeof s["package"] === "string" ? { package: s["package"].slice(0, 80) } : {}),
    ...(typeof s["tab"] === "string" ? { tab: s["tab"].slice(0, 40) } : {}),
  }),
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
  "inline-flex h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const quietButton =
  "inline-flex h-10 items-center justify-center rounded-md border border-input px-3 text-sm font-semibold hover:bg-secondary";
const nav: WorkspaceNavItem[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "orders", label: "Orders", icon: PackageOpen },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "services", label: "Services", icon: ShoppingBag },
  { id: "assistant", label: "Assistant", icon: MessageSquare },
  { id: "settings", label: "Settings", icon: Settings },
];
type PortalTab = (typeof nav)[number]["id"];
type PortalPackage = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  final_price_usd: number;
};

export function Portal() {
  const search = Route.useSearch();
  return <ClientPortal buy={search.buy} packageSlug={search.package} initialTab={search.tab} />;
}

export function ClientPortal({
  buy,
  packageSlug,
  initialTab,
  orderId,
}: {
  buy: string | undefined;
  packageSlug: string | undefined;
  initialTab: string | undefined;
  orderId?: string;
}) {
  const sb = getSupabase();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [authFailed, setAuthFailed] = useState(false);
  const [authAttempt, setAuthAttempt] = useState(0);
  const [introKind, setIntroKind] = useState<PortalIntroKind>(
    typeof window !== "undefined" && window.location.pathname === "/account"
      ? "account"
      : typeof window !== "undefined" && window.location.pathname === "/portal"
        ? "login"
        : "portal",
  );

  useEffect(() => {
    if (!sb) {
      setSession(null);
      return;
    }

    let active = true;
    setSession(undefined);
    setAuthFailed(false);
    void sb.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          toast.error("Your sign-in status couldn't be checked.");
          setAuthFailed(true);
          setSession(null);
          return;
        }
        setSession(data.session);
      })
      .catch(() => {
        if (!active) return;
        setAuthFailed(true);
        setSession(null);
      });
    const { data } = sb.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthFailed(false);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [authAttempt, sb]);

  const retryAuth = () => {
    setSession(undefined);
    setAuthFailed(false);
    setAuthAttempt((attempt) => attempt + 1);
  };

  return (
    <PortalTransition
      kind={introKind}
      loading={Boolean(sb) && session === undefined}
      failed={authFailed}
      onRetry={retryAuth}
    >
      {!sb ? (
        <p className="mx-auto max-w-md px-4 py-20">
          The client portal isn't connected yet. Please contact Haider for help.
        </p>
      ) : session === undefined ? (
        <p className="mx-auto max-w-md px-4 py-20" role="status">
          Checking your account…
        </p>
      ) : session ? (
        <OrderCenteredClientPortal
          session={session}
          buy={buy}
          packageSlug={packageSlug}
          initialTab={initialTab}
          orderId={orderId}
        />
      ) : (
        <SignIn onModeChange={setIntroKind} />
      )}
    </PortalTransition>
  );
}

function SignIn({ onModeChange }: { onModeChange: (kind: PortalIntroKind) => void }) {
  const sb = getSupabase()!;
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function run(
    action: () => Promise<{ error: { message: string } | null }>,
    friendlyError: string,
    onSuccess?: () => void,
  ) {
    setBusy(true);
    setErrorMessage(null);
    try {
      const { error } = await action();
      if (error) setErrorMessage(friendlyError);
      else onSuccess?.();
    } catch {
      setErrorMessage(friendlyError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portal-auth-page">
      <div className="portal-auth-grid" aria-hidden="true" />
      <div className="portal-auth-orb" aria-hidden="true" />
      <Card className="portal-auth-card">
        <CardHeader className="portal-auth-header">
          <div className="portal-auth-brand">
            <BrandMark className="h-8 w-8" />
            <span>Haider Mohsin</span>
          </div>
          {sentEmail ? (
            <>
              <span className="portal-auth-mail-icon" aria-hidden="true">
                <MailCheck />
              </span>
              <CardTitle className="portal-auth-title">
                <h1 id="portal-auth-title">Check your email</h1>
              </CardTitle>
              <CardDescription className="portal-auth-description">
                We sent a sign-in link to <strong>{sentEmail}</strong>.
              </CardDescription>
            </>
          ) : (
            <>
              <CardTitle className="portal-auth-title">
                <h1 id="portal-auth-title">Your workspace</h1>
              </CardTitle>
              <CardDescription className="portal-auth-description">
                Sign in or create an account with Google or email.
              </CardDescription>
            </>
          )}
        </CardHeader>
        <CardContent className="portal-auth-content">
          {sentEmail ? (
            <Button
              type="button"
              variant="ghost"
              className="portal-auth-reset"
              onClick={() => setSentEmail(null)}
            >
              Use a different email
            </Button>
          ) : (
            <>
              <div className="portal-auth-modes" role="group" aria-label="Account action">
                {(["login", "register"] as const).map((nextMode) => (
                  <button
                    key={nextMode}
                    type="button"
                    aria-pressed={mode === nextMode}
                    onClick={() => {
                      setMode(nextMode);
                      onModeChange(nextMode);
                    }}
                  >
                    {nextMode === "login" ? "Log in" : "Create account"}
                  </button>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                className="portal-auth-google"
                disabled={busy}
                onClick={() =>
                  void run(
                    () =>
                      sb.auth.signInWithOAuth({
                        provider: "google",
                        options: { redirectTo: `${window.location.origin}/app` },
                      }),
                    "Google sign-in couldn't start. Try again or use your email instead.",
                  )
                }
              >
                <span className="portal-auth-google-mark" aria-hidden="true">
                  G
                </span>
                {busy ? "Connecting to Google…" : "Continue with Google"}
              </Button>
              <div className="portal-auth-divider" aria-hidden="true">
                <span />
                <span>or use email</span>
                <span />
              </div>
              <form
                className="portal-auth-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(
                    () =>
                      sb.auth.signInWithOtp({
                        email,
                        options: { emailRedirectTo: `${window.location.origin}/app` },
                      }),
                    "We couldn't send that link. Check your email and try again.",
                    () => setSentEmail(email),
                  );
                }}
              >
                <label className="portal-auth-label" htmlFor="portal-auth-email">
                  Email address
                </label>
                <Input
                  id="portal-auth-email"
                  className="portal-auth-input"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setErrorMessage(null);
                  }}
                />
                <Button type="submit" className="portal-auth-submit" disabled={busy}>
                  {busy ? "Sending link…" : "Email me a sign-in link"}
                </Button>
              </form>
              {errorMessage && (
                <p className="portal-auth-error" role="alert">
                  {errorMessage}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function PortalDashboard({
  session,
  buy,
  packageSlug,
  initialTab,
}: {
  session: Session;
  buy: string | undefined;
  packageSlug: string | undefined;
  initialTab: string | undefined;
}) {
  const sb = getSupabase()!;
  const queryClient = useQueryClient();
  const userId = session.user.id;
  const email = session.user.email ?? "";
  const [activeTab, setActiveTab] = useState<PortalTab>(
    nav.some((item) => item.id === initialTab) ? (initialTab as PortalTab) : "home",
  );

  useEffect(() => {
    if (buy) setActiveTab("orders");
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
  const isAdmin = useQuery({
    queryKey: ["workspace-admin", userId],
    queryFn: async () => {
      const { data, error } = await sb.rpc("is_admin");
      if (error) throw error;
      return data === true;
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

  useEffect(() => {
    if (profile.isSuccess && !profile.data?.full_name?.trim()) setActiveTab("settings");
  }, [profile.data, profile.isSuccess]);

  const fullName = profile.data?.full_name?.trim();
  const displayName = fullName || "there";
  const allPayments = payments.data ?? [];
  const visiblePayments = visiblePaymentsForOrders(allPayments, orders.data ?? []);
  const duePayments = visiblePayments.filter(
    (payment) => payment.status === "due" && Boolean(payment.payment_url),
  );
  const { data: catalog } = useSuspenseQuery(contentQuery);

  return (
    <WorkspaceShell
      title={nav.find((item) => item.id === activeTab)?.label ?? "Home"}
      name={fullName ?? ""}
      email={email}
      nav={nav}
      active={activeTab}
      onNavigate={(id) => setActiveTab(id as PortalTab)}
      onSignOut={() => void sb.auth.signOut()}
      switchTo={isAdmin.data ? { label: "Admin workspace", href: "/admin" } : undefined}
    >
      <div
        className={`h-full min-h-0 ${activeTab === "assistant" ? "overflow-hidden" : "overflow-y-auto"}`}
      >
        {activeTab === "home" && (
          <section className="mx-auto max-w-6xl space-y-8 px-5 py-7 md:px-8">
            <header>
              <h2 className="text-xl font-semibold tracking-tight">Your workspace</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Welcome back, {displayName}. Here’s the latest on your work.
              </p>
            </header>
            {!fullName && (
              <p className="border border-border bg-secondary/50 p-4 text-sm">
                Add your full name in Settings to personalize your workspace.
              </p>
            )}
            <div className="grid gap-8 lg:grid-cols-2">
              <section>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold">Projects</h3>
                  <button className={quietButton} onClick={() => setActiveTab("orders")}>
                    Orders & roadmaps <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                  </button>
                </div>
                <ProjectSummary
                  projects={projects.data ?? []}
                  loading={projects.isLoading}
                  error={projects.isError}
                />
              </section>
              <section>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold">Recent orders</h3>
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
                      {duePayments.length} payment{duePayments.length === 1 ? "" : "s"} ready to pay
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      Payment links are available in Payments.
                    </span>
                  </button>
                )}
              </section>
            </div>
          </section>
        )}
        {activeTab === "orders" && (
          <section className="mx-auto max-w-6xl px-5 py-7 md:px-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">Orders</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Package, price, status, roadmap and change requests.
                </p>
              </div>
              <Link to="/packages" className={button}>
                Browse packages <ExternalLink className="ml-2 h-4 w-4" aria-hidden />
              </Link>
            </div>
            {buy && (
              <AuthenticatedOrderForm
                accessToken={session.access_token}
                name={buy}
                packageSlug={packageSlug}
                fullName={fullName ?? ""}
                email={email}
                onSubmitted={() => void orders.refetch()}
              />
            )}
            <OrderList
              orders={orders.data ?? []}
              projects={projects.data ?? []}
              packages={packages.data ?? []}
              requests={requests.data ?? []}
              accessToken={session.access_token}
              requestsUnavailable={requests.isError}
              loading={orders.isLoading}
              error={orders.isError}
              onSubmitted={() => void requests.refetch()}
            />
          </section>
        )}
        {activeTab === "payments" && (
          <section className="mx-auto max-w-6xl px-5 py-7 md:px-8">
            <h2 className="text-xl font-semibold tracking-tight">Payments</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Payment status is confirmed by Haider or the payment provider, never by a return link.
            </p>
            <PaymentList
              payments={visiblePayments}
              orders={orders.data ?? []}
              loading={orders.isLoading || payments.isLoading}
              error={orders.isError || payments.isError}
            />
          </section>
        )}
        {activeTab === "services" && (
          <section className="mx-auto max-w-6xl px-5 py-7 md:px-8">
            <h2 className="text-xl font-semibold tracking-tight">Services and packages</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Browse the same catalog available on the public site. Package prices are indicative
              until scope is confirmed.
            </p>
            <div className="mt-6 grid gap-8 lg:grid-cols-2">
              <section>
                <h3 className="text-base font-semibold">Services</h3>
                <ul className="mt-3 divide-y divide-border border-y border-border">
                  {catalog.services.map((service) => (
                    <li key={service.slug} className="flex items-center justify-between gap-4 py-4">
                      <div className="min-w-0">
                        <p className="font-medium">{service.name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{service.tagline}</p>
                      </div>
                      <Link
                        to="/app"
                        search={{ buy: service.name }}
                        className={quietButton}
                        aria-label={`Get ${service.name}`}
                      >
                        Get this
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
              <section>
                <h3 className="text-base font-semibold">Packages</h3>
                <ul className="mt-3 divide-y divide-border border-y border-border">
                  {(packages.data ?? []).map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-4 py-4">
                      <div className="min-w-0">
                        <p className="font-medium">{item.name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{item.tagline}</p>
                        <p className="mt-1 font-mono text-xs text-primary">
                          ${Number(item.final_price_usd).toFixed(2)} USD
                        </p>
                      </div>
                      <Link
                        to="/app"
                        search={{ buy: item.name, package: item.slug }}
                        className={quietButton}
                      >
                        Get this
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </section>
        )}
        {activeTab === "assistant" && (
          <PersistentAssistantChat userId={userId} accessToken={session.access_token} />
        )}
        {activeTab === "settings" && (
          <div className="mx-auto max-w-6xl px-5 py-7 md:px-8">
            <ProfileSettings
              userId={userId}
              email={email}
              name={profile.data?.full_name ?? ""}
              loading={profile.isLoading}
              error={profile.isError}
            />
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}

function AuthenticatedOrderForm({
  accessToken,
  name,
  packageSlug,
  fullName,
  email,
  onSubmitted,
}: {
  accessToken: string;
  name: string;
  packageSlug: string | undefined;
  fullName: string;
  email: string;
  onSubmitted: () => void;
}) {
  const submitOrder = useServerFn(createAuthenticatedOrder);
  const [contactName, setContactName] = useState(fullName);
  const [contactEmail, setContactEmail] = useState(email);
  const [brief, setBrief] = useState(`I'm interested in ${name}.`);
  const [links, setLinks] = useState("");
  const [busy, setBusy] = useState(false);
  const idempotencyAttempt = useRef<{ fingerprint: string; key: string } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const fingerprint = JSON.stringify({
      name: contactName,
      email: contactEmail,
      serviceName: name,
      packageSlug,
      brief,
      links,
    });
    const key =
      idempotencyAttempt.current?.fingerprint === fingerprint
        ? idempotencyAttempt.current.key
        : crypto.randomUUID();
    idempotencyAttempt.current = { fingerprint, key };
    try {
      const result = await submitOrder({
        data: {
          accessToken,
          idempotencyKey: key,
          name: contactName,
          email: contactEmail,
          serviceName: name,
          ...(packageSlug ? { packageSlug } : {}),
          brief,
          links,
        },
      });
      if (!result.ok) throw new Error(result.message);
      idempotencyAttempt.current = null;
      toast.success("Order submitted for review.");
      onSubmitted();
    } catch (error) {
      const raw = error instanceof Error ? error.message : "";
      toast.error(
        raw.includes("brief")
          ? "Add a little more detail about what you need."
          : raw.includes("email")
            ? "Enter a valid email address."
            : raw.includes("name")
              ? "Enter your name."
              : "The order couldn't be saved. Check your details and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="mt-5 grid gap-3 rounded-md border border-border bg-card p-4" onSubmit={submit}>
      <div>
        <p className="text-sm font-semibold">Place an order: {name}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          No security check needed for your signed-in account.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium">
          Your name
          <input
            className={input}
            required
            value={contactName}
            onChange={(event) => setContactName(event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Email address
          <input
            className={input}
            type="email"
            required
            value={contactEmail}
            onChange={(event) => setContactEmail(event.target.value)}
          />
        </label>
      </div>
      <label className="grid gap-1.5 text-sm font-medium">
        What do you need?
        <textarea
          className="min-h-24 rounded-md border border-input bg-card px-3 py-2 text-sm"
          required
          maxLength={2000}
          value={brief}
          onChange={(event) => setBrief(event.target.value)}
        />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        Reference links (optional)
        <input className={input} value={links} onChange={(event) => setLinks(event.target.value)} />
      </label>
      <button className={button} disabled={busy}>
        {busy ? "Saving…" : "Submit order"}
      </button>
    </form>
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
  projects,
  packages,
  requests,
  accessToken,
  requestsUnavailable,
  loading,
  error,
  onSubmitted,
}: {
  orders: Order[];
  projects: ClientProject[];
  packages: PortalPackage[];
  requests: ClientOrderRequest[];
  accessToken: string;
  requestsUnavailable: boolean;
  loading: boolean;
  error: boolean;
  onSubmitted: () => void;
}) {
  const [selectedId, setSelectedId] = useState("");
  useEffect(() => {
    if (!orders.some((order) => order.id === selectedId)) {
      setSelectedId(orders[0]?.id ?? "");
    }
  }, [orders, selectedId]);
  const selectedOrder = orders.find((order) => order.id === selectedId);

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
    <div className="mt-6 grid gap-7 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <ul className="grid content-start gap-1">
        {orders.map((order) => (
          <li key={order.id}>
            <button
              type="button"
              aria-current={selectedId === order.id ? "page" : undefined}
              onClick={() => setSelectedId(order.id)}
              className={`w-full rounded-md border p-3 text-left transition-colors ${
                selectedId === order.id
                  ? "border-primary/50 bg-secondary/60"
                  : "border-transparent hover:bg-secondary/40"
              }`}
            >
              <span className="block truncate text-sm font-semibold">
                {order.service_name || "Service request"}
              </span>
              <span className="mt-1 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                <span>{new Date(order.created_at).toLocaleDateString()}</span>
                <span className="capitalize">{order.status.replaceAll("_", " ")}</span>
              </span>
              {order.quoted_amount_usd != null && (
                <span className="mt-2 block text-sm font-medium">
                  ${Number(order.quoted_amount_usd).toFixed(2)} USD
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {selectedOrder ? (
        <article className="min-w-0">
          <header className="border-b border-border pb-4">
            <h3 className="text-xl font-semibold tracking-tight">
              {selectedOrder.package_id ? "Package" : "Service"}:{" "}
              {selectedOrder.service_name || "Service request"}
            </h3>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">Price</dt>
                <dd className="mt-1 font-medium">
                  {selectedOrder.quoted_amount_usd == null
                    ? "To be confirmed"
                    : `$${Number(selectedOrder.quoted_amount_usd).toFixed(2)} USD`}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Status</dt>
                <dd className="mt-1 capitalize">{selectedOrder.status.replaceAll("_", " ")}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Requested</dt>
                <dd className="mt-1">{new Date(selectedOrder.created_at).toLocaleDateString()}</dd>
              </div>
            </dl>
            {(selectedOrder.brief_summary || selectedOrder.note) && (
              <div className="mt-4">
                <h4 className="text-sm font-semibold">Details</h4>
                <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                  {selectedOrder.brief_summary || selectedOrder.note}
                </p>
              </div>
            )}
          </header>
          <div className="grid gap-8 py-5">
            <section>
              <h4 className="text-base font-semibold">Project roadmaps</h4>
              <p className="mt-1 text-sm text-muted-foreground">
                Roadmaps currently linked to your account.
              </p>
              <ProjectRoadmaps projects={projects} loading={false} error={false} />
            </section>
          </div>
        </article>
      ) : (
        <p className="py-6 text-sm text-muted-foreground">Select an order to view its details.</p>
      )}
    </div>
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

function PaymentList({
  payments,
  orders,
  loading,
  error,
}: {
  payments: Payment[];
  orders: Order[];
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
  const ordersById = new Map(orders.map((order) => [order.id, order]));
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
            {payment.status === "paid" &&
              ordersById.get(payment.order_id)?.status === "cancelled" &&
              ordersById.get(payment.order_id)?.refund_to_settle && (
                <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">
                  Refund to settle: reviewed based on work already done.
                </p>
              )}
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
                Pay now <ExternalLink className="ml-2 h-4 w-4" aria-hidden />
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
      <h2 className="text-xl font-semibold tracking-tight">
        {name.trim() ? "Account settings" : "Set up your profile"}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {name.trim()
          ? "Update how your name appears in the client workspace."
          : "Add your full name to finish setting up your client workspace."}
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
              autoComplete="name"
              required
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
