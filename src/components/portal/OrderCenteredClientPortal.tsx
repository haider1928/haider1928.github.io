import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowLeft,
  ArrowRight,
  Home,
  MessageSquare,
  PackageOpen,
  ShoppingBag,
  Settings,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { PersistentAssistantChat } from "@/components/portal/Assistant";
import { TimelineView } from "@/components/portal/Timeline";
import { WorkspaceShell, type WorkspaceNavItem } from "@/components/portal/WorkspaceShell";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { contentQuery } from "@/lib/content";
import {
  acceptOrderQuote,
  cancelClientOrder,
  clientMarkPaymentToVerify,
  completeOrderReview,
} from "@/lib/order-management.functions";
import { canPayOrder, isPaymentOverdue, visiblePaymentsForOrders } from "@/lib/orders.domain";
import type { Order, ClientProject } from "@/lib/portal";
import { overall, type Timeline } from "@/lib/portal";
import type { Payment } from "@/lib/payments";
import { createAuthenticatedOrder } from "@/lib/order.functions";
import { getSupabase } from "@/lib/supabase";

type PortalTab = "home" | "orders" | "services" | "assistant" | "settings";
type OrderSelection = { serviceName: string; packageSlug?: string };
type PortalPackage = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  final_price_usd: number;
};

const navigation: WorkspaceNavItem[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "orders", label: "Orders", icon: PackageOpen },
  { id: "services", label: "Services", icon: ShoppingBag },
  { id: "assistant", label: "Assistant", icon: MessageSquare },
  { id: "settings", label: "Settings", icon: Settings },
];

const statusLabel = (status: string) => status.replaceAll("_", " ");
const message = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

export function OrderCenteredClientPortal({
  session,
  buy,
  packageSlug,
  initialTab,
  orderId,
}: {
  session: Session;
  buy: string | undefined;
  packageSlug: string | undefined;
  initialTab: string | undefined;
  orderId: string | undefined;
}) {
  const sb = getSupabase()!;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userId = session.user.id;
  const email = session.user.email ?? "";
  const [tab, setTab] = useState<PortalTab>(
    orderId
      ? "orders"
      : navigation.some((item) => item.id === initialTab)
        ? (initialTab as PortalTab)
        : "home",
  );
  const [orderSelection, setOrderSelection] = useState<OrderSelection | null>(null);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [orderStep, setOrderStep] = useState<"brief" | "confirm">("brief");
  const [brief, setBrief] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const submitOrder = useServerFn(createAuthenticatedOrder);

  const orders = useQuery({
    queryKey: ["order-centered-orders", userId],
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
  const projects = useQuery({
    queryKey: ["order-centered-projects", userId, orderIds.join(",")],
    enabled: orders.isSuccess,
    queryFn: async () => {
      if (!orderIds.length) return [];
      const { data, error } = await sb.from("client_projects").select("*").in("order_id", orderIds);
      if (error) throw error;
      return (data ?? []) as ClientProject[];
    },
    refetchInterval: 60_000,
  });
  const payments = useQuery({
    queryKey: ["order-centered-payments", userId, orderIds.join(",")],
    enabled: orders.isSuccess,
    queryFn: async () => {
      if (!orderIds.length) return [];
      const { data, error } = await sb
        .from("payments")
        .select("*")
        .in("order_id", orderIds)
        .order("due_date", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Payment[];
    },
    refetchInterval: 60_000,
  });
  const profile = useQuery({
    queryKey: ["order-centered-profile", userId],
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
    queryKey: ["order-centered-admin", userId],
    queryFn: async () => {
      const { data, error } = await sb.rpc("is_admin");
      if (error) throw error;
      return data === true;
    },
  });
  const { data: catalog } = useSuspenseQuery(contentQuery);
  const packages = useQuery({
    queryKey: ["order-centered-packages"],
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

  useEffect(() => {
    if (!buy) return;
    setTab("services");
    setOrderSelection({ serviceName: buy, ...(packageSlug ? { packageSlug } : {}) });
    setBrief(`I'm interested in ${buy}.`);
    setOrderStep("brief");
    setIdempotencyKey(crypto.randomUUID());
    setOrderDialogOpen(true);
  }, [buy, packageSlug]);

  const projectByOrder = useMemo(
    () => new Map((projects.data ?? []).map((project) => [project.order_id, project])),
    [projects.data],
  );
  const paymentByOrder = useMemo(() => {
    const map = new Map<string, Payment[]>();
    for (const payment of payments.data ?? []) {
      const rows = map.get(payment.order_id) ?? [];
      rows.push(payment);
      map.set(payment.order_id, rows);
    }
    return map;
  }, [payments.data]);
  const fullName = profile.data?.full_name?.trim() || "";
  const displayName =
    fullName ||
    String(session.user.user_metadata?.["full_name"] ?? "").trim() ||
    email.split("@")[0] ||
    "there";

  const invalidateOrderData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["order-centered-orders", userId] }),
      queryClient.invalidateQueries({ queryKey: ["order-centered-projects", userId] }),
      queryClient.invalidateQueries({ queryKey: ["order-centered-payments", userId] }),
    ]);
  };

  const openOrderBrief = (selection: OrderSelection) => {
    setOrderSelection(selection);
    setBrief(`I'm interested in ${selection.serviceName}.`);
    setOrderStep("brief");
    setIdempotencyKey(crypto.randomUUID());
    setOrderDialogOpen(true);
  };

  async function submitBrief() {
    if (!orderSelection || submitLock.current || brief.trim().length < 10) return;
    submitLock.current = true;
    setSubmitting(true);
    try {
      const result = await submitOrder({
        data: {
          accessToken: session.access_token,
          idempotencyKey,
          name: displayName,
          email,
          serviceName: orderSelection.serviceName,
          ...(orderSelection.packageSlug ? { packageSlug: orderSelection.packageSlug } : {}),
          brief: brief.trim(),
        },
      });
      if (!result.ok) throw new Error(result.message);
      setOrderDialogOpen(false);
      toast.success("Your brief is saved as an order.");
      await invalidateOrderData();
      await navigate({ to: "/app/orders/$id", params: { id: result.id } });
    } catch (error) {
      toast.error(message(error));
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  const order = orderId ? orders.data?.find((item) => item.id === orderId) : undefined;
  const allOrders = orders.data ?? [];
  const allPayments = payments.data ?? [];
  const activeOrders = allOrders.filter(
    (item) => item.status !== "completed" && item.status !== "cancelled",
  );
  const selectedTab = navigation.find((item) => item.id === tab)?.label ?? "Home";

  return (
    <WorkspaceShell
      title={orderId ? (order?.display_id ?? "Order") : selectedTab}
      name={fullName}
      email={email}
      nav={navigation}
      active={tab}
      onNavigate={(id) => {
        setTab(id as PortalTab);
        if (orderId) void navigate({ to: "/app", search: { tab: id } });
      }}
      onSignOut={() => void sb.auth.signOut()}
      switchTo={isAdmin.data ? { label: "Admin workspace", href: "/admin" } : undefined}
    >
      <div
        className={`h-full min-h-0 ${tab === "assistant" ? "overflow-hidden" : "overflow-y-auto"}`}
      >
        {orderId ? (
          orders.isLoading ? (
            <p className="mx-auto max-w-5xl px-5 py-8 text-sm text-muted-foreground" role="status">
              Loading order…
            </p>
          ) : orders.isError ? (
            <p className="mx-auto max-w-5xl px-5 py-8 text-sm text-destructive">
              This order couldn't be loaded.
            </p>
          ) : order ? (
            <OrderDetail
              order={order}
              project={projectByOrder.get(order.id)}
              payments={paymentByOrder.get(order.id) ?? []}
              session={session}
              onRefresh={invalidateOrderData}
              onBrowseServices={() => void navigate({ to: "/app", search: { tab: "services" } })}
            />
          ) : (
            <div className="mx-auto max-w-5xl px-5 py-8">
              <p className="text-sm text-muted-foreground">
                This order isn't available in your account.
              </p>
              <Button className="mt-4" onClick={() => void navigate({ to: "/app" })}>
                Back to orders
              </Button>
            </div>
          )
        ) : (
          <>
            {tab === "home" && (
              <HomePage
                name={displayName}
                orders={allOrders}
                payments={allPayments}
                projects={projectByOrder}
                loading={orders.isLoading || payments.isLoading}
              />
            )}
            {tab === "orders" && (
              <OrdersPage
                orders={allOrders}
                projects={projectByOrder}
                loading={orders.isLoading || projects.isLoading}
                error={orders.isError || projects.isError}
                onBrowseServices={() => setTab("services")}
              />
            )}
            {tab === "services" && (
              <ServicesPage
                services={catalog.services}
                packages={packages.data ?? []}
                onChoose={openOrderBrief}
              />
            )}
            {tab === "assistant" && (
              <PersistentAssistantChat userId={userId} accessToken={session.access_token} />
            )}
            {tab === "settings" && (
              <ProfileSettings userId={userId} initialName={profile.data?.full_name ?? ""} />
            )}
          </>
        )}
      </div>

      <Dialog
        open={orderDialogOpen}
        onOpenChange={(open) => {
          if (submitting) return;
          setOrderDialogOpen(open);
          if (!open) setOrderStep("brief");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {orderStep === "brief"
                ? `A quick brief for ${orderSelection?.serviceName}`
                : "Confirm your order"}
            </DialogTitle>
            <DialogDescription>
              {orderStep === "brief"
                ? "Tell Haider the outcome you need. No price or commitment is set until a quote is shared."
                : "Review the service and brief before saving this order."}
            </DialogDescription>
          </DialogHeader>
          {orderStep === "brief" ? (
            <>
              <label className="grid gap-2 text-sm font-medium">
                What would you like done?
                <Textarea
                  autoFocus
                  maxLength={2000}
                  rows={5}
                  value={brief}
                  onChange={(event) => setBrief(event.target.value)}
                  placeholder="A few sentences about the outcome, audience, and constraints."
                />
              </label>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOrderDialogOpen(false)}>
                  Cancel
                </Button>
                <Button disabled={brief.trim().length < 10} onClick={() => setOrderStep("confirm")}>
                  Review brief
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>{orderSelection?.serviceName}</CardTitle>
                  <CardDescription>{email}</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm">{brief.trim()}</p>
                </CardContent>
              </Card>
              <DialogFooter>
                <Button
                  variant="outline"
                  disabled={submitting}
                  onClick={() => setOrderStep("brief")}
                >
                  Edit brief
                </Button>
                <Button disabled={submitting} onClick={() => void submitBrief()}>
                  {submitting ? "Saving…" : "Confirm and save"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </WorkspaceShell>
  );
}

function HomePage({
  name,
  orders,
  payments,
  projects,
  loading,
}: {
  name: string;
  orders: Order[];
  payments: Payment[];
  projects: Map<string | null, ClientProject>;
  loading: boolean;
}) {
  const needsAction = orders.flatMap((order) => {
    if (order.status === "completed" || order.status === "cancelled") return [];
    const orderPayments = payments.filter((payment) => payment.order_id === order.id);
    if (order.status === "quoted") return [{ order, detail: "Review and accept your quote" }];
    if (order.status === "review") return [{ order, detail: "Review the latest delivery" }];
    if (orderPayments.some((payment) => payment.status === "due")) {
      return [{ order, detail: "A payment is due" }];
    }
    return [];
  });
  const activeOrders = orders.filter(
    (order) => order.status !== "completed" && order.status !== "cancelled",
  );

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-5 py-7 md:px-8">
      <header>
        <p className="eyebrow">Client workspace</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Good to see you, {name}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Your orders, next steps, and project progress.
        </p>
      </header>
      <section aria-labelledby="needs-action-heading">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h3 id="needs-action-heading" className="text-xl font-semibold">
              Needs your action
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Quotes, payments, and delivery reviews.
            </p>
          </div>
        </div>
        {loading ? (
          <p className="mt-4 text-sm text-muted-foreground" role="status">
            Loading your orders…
          </p>
        ) : needsAction.length ? (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {needsAction.map(({ order, detail }) => (
              <li key={`${order.id}-${detail}`}>
                <Link
                  to="/app/orders/$id"
                  params={{ id: order.id }}
                  className="group flex min-h-24 items-center justify-between gap-4 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-secondary/40"
                >
                  <span className="min-w-0">
                    <span className="block font-mono text-xs text-primary">{order.display_id}</span>
                    <span className="mt-1 block font-medium">{detail}</span>
                    <span className="mt-1 block truncate text-sm text-muted-foreground">
                      {order.service_name}
                    </span>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
            You’re all caught up. We’ll show the next step here when it’s ready.
          </p>
        )}
      </section>
      <section aria-labelledby="active-orders-heading">
        <div className="flex items-end justify-between gap-3">
          <h3 id="active-orders-heading" className="text-xl font-semibold">
            Active orders
          </h3>
          <Link
            to="/app"
            search={{ tab: "orders" }}
            className="text-sm font-medium text-primary hover:underline"
          >
            All orders <ArrowRight className="ml-1 inline h-4 w-4" aria-hidden />
          </Link>
        </div>
        <OrderCards orders={activeOrders.slice(0, 4)} projects={projects} loading={loading} />
      </section>
    </main>
  );
}

function OrdersPage({
  orders,
  projects,
  loading,
  error,
  onBrowseServices,
}: {
  orders: Order[];
  projects: Map<string | null, ClientProject>;
  loading: boolean;
  error: boolean;
  onBrowseServices: () => void;
}) {
  const [filter, setFilter] = useState<"active" | "completed" | "cancelled">("active");
  const filtered = orders.filter((order) => {
    if (filter === "completed") return order.status === "completed";
    if (filter === "cancelled") return order.status === "cancelled";
    return order.status !== "completed" && order.status !== "cancelled";
  });

  return (
    <main className="mx-auto max-w-6xl px-5 py-7 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Your work</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">Orders</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Each brief, roadmap, and payment stays with its order.
          </p>
        </div>
        <Button variant="outline" onClick={onBrowseServices}>
          Browse packages
        </Button>
      </header>
      <div className="mt-7 flex flex-wrap gap-2" role="tablist" aria-label="Order status">
        {(["active", "completed", "cancelled"] as const).map((value) => (
          <Button
            key={value}
            role="tab"
            aria-selected={filter === value}
            variant={filter === value ? "secondary" : "ghost"}
            onClick={() => setFilter(value)}
          >
            {value.charAt(0).toUpperCase() + value.slice(1)}
          </Button>
        ))}
      </div>
      {loading ? (
        <p className="py-8 text-sm text-muted-foreground" role="status">
          Loading orders…
        </p>
      ) : error ? (
        <p className="py-8 text-sm text-destructive">
          Orders couldn't be loaded. Refresh and try again.
        </p>
      ) : filtered.length ? (
        <OrderCards orders={filtered} projects={projects} loading={false} />
      ) : (
        <Card className="mt-5">
          <CardContent className="py-8 text-center">
            <p className="font-medium">No {filter} orders</p>
            <p className="mt-1 text-sm text-muted-foreground">
              New work will appear here as it moves forward.
            </p>
            {filter === "active" && (
              <Button className="mt-4" onClick={onBrowseServices}>
                Browse packages
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </main>
  );
}

function OrderCards({
  orders,
  projects,
  loading,
}: {
  orders: Order[];
  projects: Map<string | null, ClientProject>;
  loading: boolean;
}) {
  if (loading) return <p className="mt-4 text-sm text-muted-foreground">Loading orders…</p>;
  if (!orders.length) {
    return (
      <Card className="mt-4">
        <CardContent className="py-8 text-center">
          <p className="font-medium">No orders yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose a service and send a short brief to get started.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <ul className="mt-4 grid gap-3">
      {orders.map((order) => {
        const progress = projects.get(order.id)?.progress ?? 0;
        return (
          <li key={order.id}>
            <Card className="grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-primary">{order.display_id}</span>
                  <Badge variant={order.status === "cancelled" ? "destructive" : "secondary"}>
                    {statusLabel(order.status)}
                  </Badge>
                </div>
                <h3 className="mt-2 truncate font-semibold">
                  {order.service_name || "Service order"}
                </h3>
                <div className="mt-3 flex items-center gap-3">
                  <div
                    className="h-1.5 min-w-28 flex-1 overflow-hidden rounded-full bg-secondary"
                    role="progressbar"
                    aria-label={`${order.display_id} progress`}
                    aria-valuenow={progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-transform"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">{progress}%</span>
                </div>
              </div>
              <Button asChild variant="outline">
                <Link to="/app/orders/$id" params={{ id: order.id }}>
                  View order <ArrowRight aria-hidden />
                </Link>
              </Button>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

function OrderDetail({
  order,
  project,
  payments,
  session,
  onRefresh,
  onBrowseServices,
}: {
  order: Order;
  project: ClientProject | undefined;
  payments: Payment[];
  session: Session;
  onRefresh: () => Promise<void>;
  onBrowseServices: () => void;
}) {
  const navigate = useNavigate();
  const acceptQuote = useServerFn(acceptOrderQuote);
  const approveReview = useServerFn(completeOrderReview);
  const cancel = useServerFn(cancelClientOrder);
  const markToVerify = useServerFn(clientMarkPaymentToVerify);
  const [busyAction, setBusyAction] = useState("");
  const paidPayments = payments.filter(
    (payment) => payment.status === "paid" && !payment.was_refunded,
  );
  const duePayment = payments.find((payment) => canPayOrder(order.status, payment.status));
  const visiblePayments = visiblePaymentsForOrders(payments, [order]);
  const progress = project?.timeline
    ? overall(project.timeline as Timeline)
    : (project?.progress ?? 0);

  async function runAction(action: "accept" | "complete" | "cancel") {
    if (busyAction) return;
    setBusyAction(action);
    try {
      if (action === "accept") {
        await acceptQuote({ data: { accessToken: session.access_token, orderId: order.id } });
        toast.success("Quote accepted.");
      } else if (action === "complete") {
        await approveReview({ data: { accessToken: session.access_token, orderId: order.id } });
        toast.success("Thanks for reviewing the delivery.");
      } else {
        const result = await cancel({
          data: { accessToken: session.access_token, orderId: order.id },
        });
        toast.success(
          result.refundToSettle
            ? "Order cancelled. Refund flagged for review."
            : "Order cancelled.",
        );
      }
      await onRefresh();
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusyAction("");
    }
  }

  async function markPaidNotice(paymentId: string) {
    if (busyAction) return;
    setBusyAction(paymentId);
    try {
      await markToVerify({ data: { accessToken: session.access_token, paymentId } });
      toast.success("Payment reported. It will move to verification.");
      await onRefresh();
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusyAction("");
    }
  }

  const nextAction = () => {
    if (order.status === "quoted") {
      return (
        <section className="rounded-lg border border-primary/30 bg-primary/5 p-5">
          <p className="text-sm font-medium">Your quote is ready</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {order.quoted_amount_usd == null
              ? "Review the proposed scope with Haider."
              : `Quoted at $${Number(order.quoted_amount_usd).toFixed(2)} USD.`}
          </p>
          <Button
            className="mt-4"
            disabled={Boolean(busyAction)}
            onClick={() => void runAction("accept")}
          >
            {busyAction === "accept" ? "Accepting…" : "Accept quote"}
          </Button>
        </section>
      );
    }
    if (order.status === "review") {
      return (
        <section className="rounded-lg border border-primary/30 bg-primary/5 p-5">
          <p className="text-sm font-medium">Ready for your review</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Check the latest work on the roadmap below.
          </p>
          <Button
            className="mt-4"
            disabled={Boolean(busyAction)}
            onClick={() => void runAction("complete")}
          >
            {busyAction === "complete" ? "Saving…" : "Approve completion"}
          </Button>
        </section>
      );
    }
    if (duePayment) {
      const overdue = isPaymentOverdue(duePayment);
      return (
        <section className="rounded-lg border border-primary/30 bg-primary/5 p-5">
          <p className="text-sm font-medium">{overdue ? "Payment overdue" : "Payment due"}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {duePayment.title} · ${Number(duePayment.amount_usd).toFixed(2)} USD
            {duePayment.due_date
              ? ` · Due ${new Date(`${duePayment.due_date}T00:00:00`).toLocaleDateString()}`
              : ""}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {duePayment.payment_url && (
              <Button asChild>
                <a href={duePayment.payment_url} target="_blank" rel="noopener noreferrer">
                  Pay securely
                </a>
              </Button>
            )}
            <Button
              variant={duePayment.payment_url ? "outline" : "default"}
              disabled={Boolean(busyAction)}
              onClick={() => void markPaidNotice(duePayment.id)}
            >
              {busyAction === duePayment.id ? "Sending…" : "I've paid"}
            </Button>
          </div>
        </section>
      );
    }
    if (
      order.status !== "cancelled" &&
      payments.some((payment) => payment.status === "to_verify")
    ) {
      return (
        <section className="rounded-lg border border-border bg-card p-5">
          <p className="font-medium">Payment verification in progress</p>
          <p className="mt-1 text-sm text-muted-foreground">
            We’ll update this order once the payment is verified.
          </p>
        </section>
      );
    }
    const messages: Partial<Record<Order["status"], string>> = {
      requested: "Your brief is saved. Haider will review it and prepare a quote.",
      accepted: "Your quote is accepted. Payment details will appear here.",
      awaiting_payment: "Your order is waiting for its next payment.",
      in_progress: "Work is in progress. Follow updates in the roadmap below.",
      completed: "This order is complete.",
      cancelled: "This order is cancelled.",
    };
    return (
      <section className="rounded-lg border border-border bg-card p-5">
        <p className="font-medium">{messages[order.status] ?? "Your order is up to date."}</p>
      </section>
    );
  };

  return (
    <main className="mx-auto max-w-5xl px-5 py-6 md:px-8">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => void navigate({ to: "/app", search: { tab: "orders" } })}
      >
        <ArrowLeft aria-hidden /> Orders
      </Button>
      <header className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-primary">{order.display_id}</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">
            {order.service_name || "Service order"}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Created {new Date(order.created_at).toLocaleDateString()}
          </p>
        </div>
        <Badge
          variant={order.status === "cancelled" ? "destructive" : "secondary"}
          className="capitalize"
        >
          {statusLabel(order.status)}
        </Badge>
      </header>

      <div className="mt-6">{nextAction()}</div>
      {order.refund_to_settle && (
        <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          Refunds are reviewed based on work already done.
        </p>
      )}

      <section className="mt-8">
        <p className="eyebrow">Progress · {progress}%</p>
        <h3 className="mt-2 text-xl font-semibold">Roadmap</h3>
        <Card className="mt-4 p-5">
          {project?.timeline ? (
            <TimelineView timeline={project.timeline as Timeline} />
          ) : (
            <p className="text-sm text-muted-foreground">
              The roadmap will appear here once work is planned.
            </p>
          )}
        </Card>
      </section>
      <section className="mt-8 grid gap-8 lg:grid-cols-2">
        <div>
          <h3 className="text-xl font-semibold">Order details</h3>
          <dl className="mt-3 grid gap-3 rounded-lg border border-border bg-card p-4 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Brief</dt>
              <dd className="mt-1 whitespace-pre-wrap">
                {order.brief_summary || order.note || "—"}
              </dd>
            </div>
            {order.quoted_amount_usd != null && (
              <div>
                <dt className="text-xs text-muted-foreground">Quote</dt>
                <dd className="mt-1 font-medium">
                  ${Number(order.quoted_amount_usd).toFixed(2)} USD
                </dd>
              </div>
            )}
          </dl>
        </div>
        <section>
          <h3 className="text-xl font-semibold">Payments</h3>
          {visiblePayments.length ? (
            <ul className="mt-3 grid gap-3">
              {visiblePayments.map((payment) => (
                <li key={payment.id}>
                  <Card className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{payment.title}</p>
                        {payment.description && (
                          <p className="mt-1 text-sm text-muted-foreground">
                            {payment.description}
                          </p>
                        )}
                      </div>
                      <strong className="whitespace-nowrap text-sm">
                        ${Number(payment.amount_usd).toFixed(2)}
                      </strong>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <Badge variant={isPaymentOverdue(payment) ? "destructive" : "outline"}>
                        {isPaymentOverdue(payment)
                          ? "Overdue"
                          : payment.was_refunded
                            ? "Refunded"
                            : statusLabel(payment.status)}
                      </Badge>
                      <span className="text-muted-foreground">
                        {payment.due_date
                          ? `Due ${new Date(`${payment.due_date}T00:00:00`).toLocaleDateString()}`
                          : "No due date"}
                      </span>
                    </div>
                    {canPayOrder(order.status, payment.status) && (
                      <Button
                        className="mt-3 w-full"
                        variant="outline"
                        disabled={Boolean(busyAction)}
                        onClick={() => void markPaidNotice(payment.id)}
                      >
                        {busyAction === payment.id ? "Sending…" : "I've paid"}
                      </Button>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No payment requests yet.</p>
          )}
        </section>
      </section>

      {order.status !== "completed" && order.status !== "cancelled" && (
        <div className="mt-8 border-t border-border pt-5">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="text-muted-foreground hover:text-destructive">
                Cancel order
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Cancel {order.display_id}?</AlertDialogTitle>
                <AlertDialogDescription>
                  This cancels the order immediately. This doesn’t require admin approval.
                  {paidPayments.length > 0 && (
                    <span className="mt-2 block font-medium text-foreground">
                      Refunds are reviewed based on work already done.
                    </span>
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={busyAction === "cancel"}>Keep order</AlertDialogCancel>
                <AlertDialogAction
                  disabled={busyAction === "cancel"}
                  onClick={() => void runAction("cancel")}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {busyAction === "cancel" ? "Cancelling…" : "Cancel order"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button variant="link" className="ml-2" onClick={onBrowseServices}>
            Browse packages
          </Button>
        </div>
      )}
    </main>
  );
}

function ServicesPage({
  services,
  packages,
  onChoose,
}: {
  services: Array<{ name: string; tagline: string }>;
  packages: PortalPackage[];
  onChoose: (selection: OrderSelection) => void;
}) {
  return (
    <main className="mx-auto max-w-6xl space-y-8 px-5 py-7 md:px-8">
      <header>
        <p className="eyebrow">Browse the catalog</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Services</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Choose a starting point. Your scope and quote are confirmed after you share a brief.
        </p>
      </header>
      <section>
        <h3 className="text-xl font-semibold">Services</h3>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {services.map((service) => (
            <li key={service.name}>
              <Card className="flex h-full flex-col">
                <CardHeader>
                  <CardTitle>{service.name}</CardTitle>
                  <CardDescription>{service.tagline}</CardDescription>
                </CardHeader>
                <CardContent className="mt-auto">
                  <Button variant="outline" onClick={() => onChoose({ serviceName: service.name })}>
                    Get this
                  </Button>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="text-xl font-semibold">Packages</h3>
        {packages.length ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {packages.map((item) => (
              <li key={item.id}>
                <Card className="flex h-full flex-col">
                  <CardHeader>
                    <CardTitle>{item.name}</CardTitle>
                    <CardDescription>{item.tagline}</CardDescription>
                  </CardHeader>
                  <CardContent className="mt-auto">
                    <p className="mb-4 font-mono text-sm text-primary">
                      ${Number(item.final_price_usd).toFixed(2)} USD · indicative
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => onChoose({ serviceName: item.name, packageSlug: item.slug })}
                    >
                      Get this
                    </Button>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No packages are available right now.</p>
        )}
      </section>
    </main>
  );
}

function ProfileSettings({ userId, initialName }: { userId: string; initialName: string }) {
  const sb = getSupabase()!;
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  useEffect(() => setName(initialName), [initialName]);

  return (
    <main className="mx-auto max-w-3xl px-5 py-7 md:px-8">
      <p className="eyebrow">Your account</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight">Settings</h2>
      <form
        className="mt-6 grid max-w-xl gap-4 rounded-lg border border-border bg-card p-5"
        onSubmit={async (event) => {
          event.preventDefault();
          setSaving(true);
          const { error } = await sb
            .from("profiles")
            .update({ full_name: name.trim() })
            .eq("id", userId);
          setSaving(false);
          if (error) toast.error("Your profile couldn't be saved.");
          else toast.success("Profile saved.");
        }}
      >
        <label className="grid gap-2 text-sm font-medium">
          Full name
          <Input maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <Button type="submit" className="justify-self-start" disabled={saving}>
          {saving ? "Saving…" : "Save settings"}
        </Button>
      </form>
    </main>
  );
}
