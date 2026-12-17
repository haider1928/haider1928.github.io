import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  ClipboardList,
  CreditCard,
  FileText,
  LayoutDashboard,
  PackageOpen,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { WorkspaceShell, type WorkspaceNavItem } from "@/components/portal/WorkspaceShell";
import { TimelineView } from "@/components/portal/Timeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  ORDER_STATUSES,
  allowedOrderTransitions,
  isPaymentOverdue,
  type OrderStatus,
} from "@/lib/orders.domain";
import {
  setAdminOrderQuote,
  setAdminOrderStatus,
  saveOrderRoadmap as saveAdminRoadmap,
} from "@/lib/order-management.functions";
import { createPaymentItem, setPaymentStatus } from "@/lib/payment.functions";
import { createClientAccount, draftTimeline } from "@/lib/portal.functions";
import {
  overall,
  STAGE_ICONS,
  type ClientProject,
  type Order,
  type Stage,
  type Timeline,
} from "@/lib/portal";
import type { Payment } from "@/lib/payments";
import { getSupabase } from "@/lib/supabase";

type AdminTab = "today" | "orders" | "payments" | "clients" | "leads" | "catalog";
type CatalogTab = "services" | "packages" | "quick" | "artwork";
type Client = { id: string; email: string; full_name: string; role: string };
type Lead = { id: string; name: string; email: string | null; created_at: string; purpose: string };

const adminNav: WorkspaceNavItem[] = [
  { id: "today", label: "Today", icon: LayoutDashboard },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "clients", label: "Clients", icon: Users },
  { id: "leads", label: "Leads", icon: FileText },
  { id: "catalog", label: "Catalog", icon: PackageOpen, section: "Manage" },
];

const message = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";
const label = (value: string) => value.replaceAll("_", " ");
const today = () => new Date().toISOString().slice(0, 10);
const emptyTimeline = (): Timeline => ({ stages: [] });

async function adminToken() {
  const { data } = await getSupabase()!.auth.getSession();
  if (!data.session?.access_token) throw new Error("Your admin session expired. Sign in again.");
  return data.session.access_token;
}

export function OrderCenteredAdminPortal({
  children,
  email,
  name,
  content,
}: {
  children: ReactNode;
  email: string;
  name: string;
  content: { catalog: ReactNode; packages: ReactNode; quick: ReactNode; artwork: ReactNode };
}) {
  const sb = getSupabase()!;
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>("today");
  const [selectedOrderId, setSelectedOrderId] = useState("");

  const orders = useQuery({
    queryKey: ["admin-order-center-orders"],
    queryFn: async () => {
      const { data, error } = await sb
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Order[];
    },
    refetchInterval: 60_000,
  });
  const payments = useQuery({
    queryKey: ["admin-order-center-payments"],
    queryFn: async () => {
      const { data, error } = await sb.from("payments").select("*").order("due_date");
      if (error) throw error;
      return (data ?? []) as Payment[];
    },
    refetchInterval: 60_000,
  });
  const projects = useQuery({
    queryKey: ["admin-order-center-projects"],
    queryFn: async () => {
      const { data, error } = await sb
        .from("client_projects")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ClientProject[];
    },
  });
  const clients = useQuery({
    queryKey: ["admin-order-center-clients"],
    queryFn: async () => {
      const { data, error } = await sb
        .from("profiles")
        .select("id,email,full_name,role")
        .eq("role", "client")
        .order("email");
      if (error) throw error;
      return (data ?? []) as Client[];
    },
  });
  const projectByOrder = useMemo(
    () => new Map((projects.data ?? []).map((project) => [project.order_id, project])),
    [projects.data],
  );
  const orderById = useMemo(
    () => new Map((orders.data ?? []).map((order) => [order.id, order])),
    [orders.data],
  );

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-order-center-orders"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-order-center-payments"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-order-center-projects"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-order-center-clients"] }),
    ]);
  };

  const selectedOrder = orders.data?.find((order) => order.id === selectedOrderId);
  const activeTab = selectedOrder ? "orders" : tab;
  const selectedTabLabel = adminNav.find((item) => item.id === activeTab)?.label ?? "Today";

  return (
    <WorkspaceShell
      title={selectedOrder ? selectedOrder.display_id : selectedTabLabel}
      name={name}
      email={email}
      nav={adminNav}
      active={activeTab}
      onNavigate={(id) => {
        setSelectedOrderId("");
        setTab(id as AdminTab);
      }}
      onSignOut={() => void sb.auth.signOut()}
      switchTo={{ label: "Client workspace", href: "/app" }}
    >
      <div className="h-full overflow-y-auto">
        {orders.isError || payments.isError || projects.isError ? (
          <div className="mx-auto max-w-6xl px-5 py-8">
            <p className="text-sm text-destructive">
              Some order data couldn't be loaded. Refresh and try again.
            </p>
          </div>
        ) : null}
        {activeTab === "today" && (
          <Today
            orders={orders.data ?? []}
            payments={payments.data ?? []}
            loading={orders.isLoading || payments.isLoading}
            onOpenOrder={(id) => {
              setTab("orders");
              setSelectedOrderId(id);
            }}
            onOpenPayments={() => setTab("payments")}
            onOpenLeads={() => setTab("leads")}
          />
        )}
        {activeTab === "orders" &&
          (selectedOrder ? (
            <AdminOrderDetail
              order={selectedOrder}
              project={projectByOrder.get(selectedOrder.id)}
              payments={(payments.data ?? []).filter(
                (payment) => payment.order_id === selectedOrder.id,
              )}
              onBack={() => setSelectedOrderId("")}
              onRefresh={refresh}
            />
          ) : (
            <OrdersTable
              orders={orders.data ?? []}
              loading={orders.isLoading}
              onOpen={(id) => setSelectedOrderId(id)}
            />
          ))}
        {activeTab === "payments" && (
          <PaymentsPage
            payments={payments.data ?? []}
            orders={orderById}
            loading={payments.isLoading}
            onRefresh={refresh}
          />
        )}
        {activeTab === "clients" && (
          <ClientsPage
            clients={clients.data ?? []}
            orders={orders.data ?? []}
            payments={payments.data ?? []}
            loading={clients.isLoading || orders.isLoading || payments.isLoading}
          />
        )}
        {activeTab === "leads" && (
          <div className="mx-auto max-w-6xl px-5 py-7 md:px-8">{children}</div>
        )}
        {activeTab === "catalog" && <Catalog content={content} />}
      </div>
    </WorkspaceShell>
  );
}

function Today({
  orders,
  payments,
  loading,
  onOpenOrder,
  onOpenPayments,
  onOpenLeads,
}: {
  orders: Order[];
  payments: Payment[];
  loading: boolean;
  onOpenOrder: (id: string) => void;
  onOpenPayments: () => void;
  onOpenLeads: () => void;
}) {
  const sb = getSupabase()!;
  const leads = useQuery({
    queryKey: ["admin-order-center-new-leads"],
    queryFn: async () => {
      const { data, error, count } = await sb
        .from("submissions")
        .select("id,name,email,created_at,purpose", { count: "exact" })
        .eq("status", "new")
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return { items: (data ?? []) as Lead[], count: count ?? 0 };
    },
  });
  const requested = orders.filter((order) => order.status === "requested");
  const toVerify = payments.filter((payment) => payment.status === "to_verify");
  const overdue = payments.filter((payment) => isPaymentOverdue(payment));
  const refunds = orders.filter((order) => order.refund_to_settle);
  const cancellations = orders.filter((order) => order.status === "cancelled");

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-5 py-7 md:px-8">
      <header>
        <p className="eyebrow">Admin workspace</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Today</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The orders and follow-ups that need attention.
        </p>
      </header>
      {loading ? (
        <p className="text-sm text-muted-foreground" role="status">
          Loading today’s work…
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <AttentionCard
            title="New requests"
            count={requested.length}
            empty="No new requests."
            icon={<ClipboardList aria-hidden />}
          >
            {requested.slice(0, 6).map((order) => (
              <button
                key={order.id}
                type="button"
                className="flex w-full items-center justify-between gap-3 border-t border-border py-3 text-left first:border-0"
                onClick={() => onOpenOrder(order.id)}
              >
                <span className="min-w-0">
                  <span className="block font-mono text-xs text-primary">{order.display_id}</span>
                  <span className="mt-1 block truncate text-sm font-medium">
                    {order.contact_name} · {order.service_name}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
              </button>
            ))}
          </AttentionCard>
          <AttentionCard
            title="Payments to verify"
            count={toVerify.length}
            empty="No payments waiting for verification."
            icon={<CreditCard aria-hidden />}
            onViewAll={onOpenPayments}
          >
            {toVerify.slice(0, 6).map((payment) => (
              <PaymentAttention
                key={payment.id}
                payment={payment}
                order={orders.find((order) => order.id === payment.order_id)}
                onOpenOrder={onOpenOrder}
              />
            ))}
          </AttentionCard>
          <AttentionCard
            title="Overdue"
            count={overdue.length}
            empty="No overdue payments."
            icon={<CalendarClock aria-hidden />}
            onViewAll={onOpenPayments}
          >
            {overdue.slice(0, 6).map((payment) => (
              <PaymentAttention
                key={payment.id}
                payment={payment}
                order={orders.find((order) => order.id === payment.order_id)}
                onOpenOrder={onOpenOrder}
              />
            ))}
          </AttentionCard>
          <AttentionCard
            title="Refunds to settle"
            count={refunds.length}
            empty="No refunds to settle."
            icon={<CreditCard aria-hidden />}
          >
            {refunds.slice(0, 6).map((order) => (
              <button
                key={order.id}
                type="button"
                className="flex w-full items-center justify-between gap-3 border-t border-border py-3 text-left first:border-0"
                onClick={() => onOpenOrder(order.id)}
              >
                <span>
                  <span className="font-mono text-xs text-primary">{order.display_id}</span>
                  <span className="mt-1 block text-sm font-medium">
                    {order.contact_name} · Refund to settle
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
              </button>
            ))}
          </AttentionCard>
          <AttentionCard
            title="Cancellations"
            count={cancellations.length}
            empty="No recent cancellations."
            icon={<X aria-hidden />}
          >
            {cancellations.slice(0, 6).map((order) => (
              <button
                key={order.id}
                type="button"
                className="flex w-full items-center justify-between gap-3 border-t border-border py-3 text-left first:border-0"
                onClick={() => onOpenOrder(order.id)}
              >
                <span>
                  <span className="font-mono text-xs text-primary">{order.display_id}</span>
                  <span className="mt-1 block text-sm font-medium">
                    {order.contact_name} · {order.service_name}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
              </button>
            ))}
          </AttentionCard>
          <AttentionCard
            title="New leads"
            count={leads.data?.count ?? 0}
            empty={leads.isError ? "New leads couldn't be loaded." : "No new contact submissions."}
            icon={<Users aria-hidden />}
            onViewAll={onOpenLeads}
          >
            {leads.data?.items.map((lead) => (
              <button
                key={lead.id}
                type="button"
                className="flex w-full items-center justify-between gap-3 border-t border-border py-3 text-left first:border-0"
                onClick={onOpenLeads}
              >
                <span>
                  <span className="block text-sm font-medium">{lead.name}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {lead.email || lead.purpose} · {new Date(lead.created_at).toLocaleDateString()}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
              </button>
            ))}
          </AttentionCard>
        </div>
      )}
    </main>
  );
}

function AttentionCard({
  title,
  count,
  empty,
  icon,
  children,
  onViewAll,
}: {
  title: string;
  count: number;
  empty: string;
  icon: ReactNode;
  children: ReactNode;
  onViewAll?: () => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-md bg-secondary text-primary">
            {icon}
          </span>
          <div>
            <CardTitle className="text-base">{title}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">{count} to review</p>
          </div>
        </div>
        {onViewAll && (
          <Button variant="ghost" size="sm" onClick={onViewAll}>
            View all
          </Button>
        )}
      </CardHeader>
      <CardContent className="pt-0">
        {count ? (
          <div>{children}</div>
        ) : (
          <p className="border-t border-border pt-3 text-sm text-muted-foreground">{empty}</p>
        )}
      </CardContent>
    </Card>
  );
}

function PaymentAttention({
  payment,
  order,
  onOpenOrder,
}: {
  payment: Payment;
  order: Order | undefined;
  onOpenOrder: (id: string) => void;
}) {
  return (
    <button
      type="button"
      className="flex w-full items-center justify-between gap-3 border-t border-border py-3 text-left first:border-0"
      onClick={() => order && onOpenOrder(order.id)}
    >
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">
          {payment.title} · ${Number(payment.amount_usd).toFixed(2)}
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">
          {order?.display_id ?? "Order"} · {order?.contact_name ?? "Client"}
        </span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
    </button>
  );
}

function OrdersTable({
  orders,
  loading,
  onOpen,
}: {
  orders: Order[];
  loading: boolean;
  onOpen: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | OrderStatus>("all");
  const filtered = orders.filter((order) => {
    const text =
      `${order.display_id} ${order.service_name} ${order.contact_name} ${order.contact_email} ${order.brief_summary}`.toLowerCase();
    return (status === "all" || order.status === status) && text.includes(query.toLowerCase());
  });

  return (
    <main className="mx-auto max-w-6xl px-5 py-7 md:px-8">
      <header>
        <p className="eyebrow">Order management</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Orders</h2>
      </header>
      <label className="relative mt-6 block max-w-lg">
        <Search
          className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          className="pl-9"
          placeholder="Search ID, service, client, or brief"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div
        className="mt-4 flex gap-1 overflow-x-auto pb-2"
        role="tablist"
        aria-label="Filter orders by status"
      >
        {(["all", ...ORDER_STATUSES] as const).map((value) => (
          <Button
            key={value}
            role="tab"
            aria-selected={status === value}
            variant={status === value ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setStatus(value)}
          >
            {value === "all" ? "All" : label(value)}
          </Button>
        ))}
      </div>
      <div className="mt-3 overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-border text-xs text-muted-foreground">
            <tr>
              {["Order", "Client", "Service", "Status", "Quote", ""].map((heading) => (
                <th key={heading} className="px-4 py-3 font-medium">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted-foreground">
                  Loading orders…
                </td>
              </tr>
            ) : filtered.length ? (
              filtered.map((order) => (
                <tr
                  key={order.id}
                  className="border-b border-border last:border-0 hover:bg-secondary/30"
                >
                  <td className="px-4 py-3 font-mono text-xs text-primary">{order.display_id}</td>
                  <td className="px-4 py-3">
                    <span className="block font-medium">{order.contact_name}</span>
                    <span className="text-xs text-muted-foreground">{order.contact_email}</span>
                  </td>
                  <td className="px-4 py-3">{order.service_name}</td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={order.status === "cancelled" ? "destructive" : "secondary"}
                      className="capitalize"
                    >
                      {label(order.status)}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {order.quoted_amount_usd == null
                      ? "—"
                      : `$${Number(order.quoted_amount_usd).toFixed(2)}`}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="outline" size="sm" onClick={() => onOpen(order.id)}>
                      Open
                    </Button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted-foreground">
                  No matching orders.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}

function AdminOrderDetail({
  order,
  project,
  payments,
  onBack,
  onRefresh,
}: {
  order: Order;
  project: ClientProject | undefined;
  payments: Payment[];
  onBack: () => void;
  onRefresh: () => Promise<void>;
}) {
  const setQuote = useServerFn(setAdminOrderQuote);
  const setStatus = useServerFn(setAdminOrderStatus);
  const saveRoadmap = useServerFn(saveAdminRoadmap);
  const createPayment = useServerFn(createPaymentItem);
  const updatePayment = useServerFn(setPaymentStatus);
  const createDraft = useServerFn(draftTimeline);
  const [quote, setQuoteValue] = useState("");
  const [nextStatus, setNextStatus] = useState<OrderStatus | "">("");
  const [timeline, setTimeline] = useState<Timeline>(emptyTimeline());
  const [roadmapTitle, setRoadmapTitle] = useState("");
  const [roadmapSummary, setRoadmapSummary] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [showPublic, setShowPublic] = useState(false);
  const [aiUpdate, setAiUpdate] = useState("");
  const [paymentTitle, setPaymentTitle] = useState("");
  const [paymentDescription, setPaymentDescription] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDueDate, setPaymentDueDate] = useState("");
  const [paymentUrl, setPaymentUrl] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    setQuoteValue(order.quoted_amount_usd == null ? "" : String(order.quoted_amount_usd));
    setNextStatus("");
    setTimeline((project?.timeline as Timeline | undefined) ?? emptyTimeline());
    setRoadmapTitle(project?.title || order.service_name);
    setRoadmapSummary(project?.summary ?? "");
    setDemoUrl(project?.demo_url ?? "");
    setThumbnailUrl(project?.thumbnail_url ?? "");
    setShowPublic(project?.show_public ?? false);
  }, [order, project]);

  async function saveQuote() {
    if (busy) return;
    setBusy("quote");
    try {
      await setQuote({
        data: { token: await adminToken(), orderId: order.id, amountUsd: Number(quote) },
      });
      toast.success("Quote saved.");
      await onRefresh();
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  }

  async function saveOrderStatus() {
    if (!nextStatus || busy) return;
    setBusy("status");
    try {
      await setStatus({
        data: { token: await adminToken(), orderId: order.id, status: nextStatus },
      });
      toast.success("Order status updated.");
      setNextStatus("");
      await onRefresh();
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  }

  async function saveOrderRoadmap() {
    if (busy) return;
    setBusy("roadmap");
    try {
      await saveRoadmap({
        data: {
          token: await adminToken(),
          orderId: order.id,
          timeline,
          title: roadmapTitle,
          summary: roadmapSummary,
          thumbnailUrl,
          demoUrl,
          showPublic,
        },
      });
      toast.success("Roadmap and portfolio settings saved.");
      await onRefresh();
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  }

  async function applyAiUpdate() {
    if (!aiUpdate.trim() || busy) return;
    setBusy("ai");
    try {
      const result = await createDraft({
        data: {
          token: await adminToken(),
          title: roadmapTitle || order.service_name,
          summary: roadmapSummary,
          update: aiUpdate.trim(),
          current: timeline,
        },
      });
      setTimeline(result);
      setAiUpdate("");
      toast.success("AI roadmap draft ready. Review it, then save.");
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  }

  async function addPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy("payment");
    try {
      await createPayment({
        data: {
          token: await adminToken(),
          orderId: order.id,
          title: paymentTitle,
          description: paymentDescription,
          amountUsd: Number(paymentAmount),
          dueDate: paymentDueDate,
          paymentUrl,
        },
      });
      toast.success("Payment added to this order.");
      setPaymentTitle("");
      setPaymentDescription("");
      setPaymentAmount("");
      setPaymentDueDate("");
      setPaymentUrl("");
      await onRefresh();
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  }

  async function markPaid(payment: Payment) {
    if (busy) return;
    setBusy(payment.id);
    try {
      await updatePayment({
        data: { token: await adminToken(), paymentId: payment.id, status: "paid" },
      });
      toast.success("Payment marked paid.");
      await onRefresh();
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  }

  async function uploadThumbnail(file: File | undefined) {
    if (!file) return;
    const sb = getSupabase()!;
    const path = `${crypto.randomUUID()}.${file.name.split(".").pop()}`;
    const { error } = await sb.storage.from("thumbnails").upload(path, file);
    if (error) {
      toast.error(error.message);
      return;
    }
    setThumbnailUrl(sb.storage.from("thumbnails").getPublicUrl(path).data.publicUrl);
  }

  const transitions = allowedOrderTransitions(order.status);
  const progress = overall(timeline);

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-5 py-6 md:px-8">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft aria-hidden /> Orders
      </Button>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-primary">{order.display_id}</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">{order.service_name}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {order.contact_name} · {order.contact_email}
          </p>
        </div>
        <Badge
          variant={order.status === "cancelled" ? "destructive" : "secondary"}
          className="capitalize"
        >
          {label(order.status)}
        </Badge>
      </header>
      {order.refund_to_settle && (
        <p className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm font-medium">
          Refund to settle
        </p>
      )}

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Quote</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">
              Only an admin can set or change the order price.
            </p>
            <div className="flex flex-wrap gap-2">
              <label className="flex min-w-48 flex-1 items-center gap-2">
                <span className="text-sm">$</span>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={quote}
                  onChange={(event) => setQuoteValue(event.target.value)}
                  aria-label="Quote amount in USD"
                />
                <span className="text-sm text-muted-foreground">USD</span>
              </label>
              <Button
                disabled={busy !== "" || !quote || !["requested", "quoted"].includes(order.status)}
                onClick={() => void saveQuote()}
              >
                {busy === "quote"
                  ? "Saving…"
                  : order.status === "quoted"
                    ? "Update quote"
                    : "Set quote"}
              </Button>
            </div>
            {order.status === "requested" && (
              <p className="mt-2 text-xs text-muted-foreground">
                Saving the quote moves this order to Quoted.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Change status</CardTitle>
          </CardHeader>
          <CardContent>
            {transitions.length ? (
              <div className="flex flex-wrap gap-2">
                <select
                  className="h-10 min-w-48 flex-1 rounded-md border border-input bg-card px-3 text-sm capitalize"
                  value={nextStatus}
                  onChange={(event) => setNextStatus(event.target.value as OrderStatus | "")}
                >
                  <option value="">Choose next status</option>
                  {transitions.map((status) => (
                    <option key={status} value={status}>
                      {label(status)}
                    </option>
                  ))}
                </select>
                <Button
                  disabled={busy !== "" || !nextStatus}
                  onClick={() => void saveOrderStatus()}
                >
                  {busy === "status" ? "Saving…" : "Update status"}
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">This order is closed.</p>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-7 lg:grid-cols-[minmax(0,1.3fr)_minmax(19rem,0.7fr)]">
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Order brief</CardTitle>
              <p className="text-sm text-muted-foreground">
                Received {new Date(order.created_at).toLocaleString()}
              </p>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm">
                {order.brief_summary || order.note || "No brief was provided."}
              </p>
            </CardContent>
          </Card>
          <Card className="mt-5">
            <CardHeader>
              <CardTitle>Order roadmap</CardTitle>
              <p className="text-sm text-muted-foreground">
                {progress}% complete · saved on this order
              </p>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-medium">
                  Roadmap title
                  <Input
                    value={roadmapTitle}
                    maxLength={120}
                    onChange={(event) => setRoadmapTitle(event.target.value)}
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  Summary
                  <Input
                    value={roadmapSummary}
                    maxLength={2000}
                    onChange={(event) => setRoadmapSummary(event.target.value)}
                  />
                </label>
              </div>
              <div className="rounded-md border border-border p-3">
                <label className="grid gap-2 text-sm font-medium">
                  AI roadmap update
                  <Textarea
                    rows={2}
                    maxLength={4000}
                    value={aiUpdate}
                    onChange={(event) => setAiUpdate(event.target.value)}
                    placeholder="Describe what changed or what should be added."
                  />
                </label>
                <Button
                  className="mt-3"
                  variant="outline"
                  disabled={!aiUpdate.trim() || busy !== ""}
                  onClick={() => void applyAiUpdate()}
                >
                  {busy === "ai" ? "Drafting…" : "Draft AI update"}
                </Button>
              </div>
              {!timeline.stages.length && (
                <p className="text-sm text-muted-foreground">
                  No roadmap yet. Add a stage or draft one with AI.
                </p>
              )}
              <ol className="grid gap-4">
                {timeline.stages.map((stage, stageIndex) => (
                  <li
                    key={`${stageIndex}-${stage.title}`}
                    className="rounded-md border border-border p-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-[1fr_10rem_auto]">
                      <Input
                        value={stage.title}
                        maxLength={80}
                        aria-label={`Stage ${stageIndex + 1} title`}
                        onChange={(event) =>
                          setTimeline((current) =>
                            updateStage(current, stageIndex, { title: event.target.value }),
                          )
                        }
                      />
                      <select
                        className="h-10 rounded-md border border-input bg-card px-3 text-sm"
                        value={stage.icon}
                        aria-label={`Stage ${stageIndex + 1} icon`}
                        onChange={(event) =>
                          setTimeline((current) =>
                            updateStage(current, stageIndex, { icon: event.target.value }),
                          )
                        }
                      >
                        {STAGE_ICONS.map((icon) => (
                          <option key={icon} value={icon}>
                            {label(icon)}
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove stage ${stageIndex + 1}`}
                        onClick={() =>
                          setTimeline((current) => ({
                            stages: current.stages.filter((_, index) => index !== stageIndex),
                          }))
                        }
                      >
                        <X aria-hidden />
                      </Button>
                    </div>
                    <Textarea
                      className="mt-3"
                      rows={2}
                      maxLength={300}
                      value={stage.note}
                      aria-label={`Stage ${stageIndex + 1} note`}
                      onChange={(event) =>
                        setTimeline((current) =>
                          updateStage(current, stageIndex, { note: event.target.value }),
                        )
                      }
                    />
                    <ul className="mt-3 grid gap-2">
                      {stage.tasks.map((task, taskIndex) => (
                        <li key={`${taskIndex}-${task.title}`} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={task.done}
                            aria-label={`Task ${taskIndex + 1} complete`}
                            onChange={() =>
                              setTimeline((current) =>
                                updateTask(current, stageIndex, taskIndex, { done: !task.done }),
                              )
                            }
                          />
                          <Input
                            className="h-9"
                            value={task.title}
                            maxLength={140}
                            aria-label={`Task ${taskIndex + 1} title`}
                            onChange={(event) =>
                              setTimeline((current) =>
                                updateTask(current, stageIndex, taskIndex, {
                                  title: event.target.value,
                                }),
                              )
                            }
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove task ${taskIndex + 1}`}
                            onClick={() =>
                              setTimeline((current) =>
                                updateStage(current, stageIndex, {
                                  tasks: stage.tasks.filter((_, index) => index !== taskIndex),
                                }),
                              )
                            }
                          >
                            <X aria-hidden />
                          </Button>
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="mt-3"
                      variant="ghost"
                      size="sm"
                      disabled={stage.tasks.length >= 20}
                      onClick={() =>
                        setTimeline((current) =>
                          updateStage(current, stageIndex, {
                            tasks: [...stage.tasks, { title: "", done: false }],
                          }),
                        )
                      }
                    >
                      <Plus aria-hidden /> Add task
                    </Button>
                  </li>
                ))}
              </ol>
              <Button
                variant="outline"
                disabled={timeline.stages.length >= 12}
                onClick={() =>
                  setTimeline((current) => ({ stages: [...current.stages, newStage()] }))
                }
              >
                <Plus aria-hidden /> Add stage
              </Button>
              {timeline.stages.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-sm font-medium">
                    Preview client roadmap
                  </summary>
                  <div className="mt-4">
                    <TimelineView timeline={timeline} />
                  </div>
                </details>
              )}
            </CardContent>
          </Card>
          <Card className="mt-5">
            <CardHeader>
              <CardTitle>Portfolio settings</CardTitle>
              <p className="text-sm text-muted-foreground">
                Public project settings stay attached to this order.
              </p>
            </CardHeader>
            <CardContent className="grid gap-4">
              <label className="grid gap-1.5 text-sm font-medium">
                Demo link
                <Input
                  type="url"
                  value={demoUrl}
                  onChange={(event) => setDemoUrl(event.target.value)}
                  placeholder="https://"
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                Thumbnail URL
                <Input
                  type="url"
                  value={thumbnailUrl}
                  onChange={(event) => setThumbnailUrl(event.target.value)}
                  placeholder="https://"
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                Upload thumbnail
                <input
                  type="file"
                  accept="image/*"
                  className="block text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2"
                  onChange={(event) => void uploadThumbnail(event.target.files?.[0])}
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={showPublic}
                  onChange={(event) => setShowPublic(event.target.checked)}
                />{" "}
                Show on public portfolio
              </label>
              <Button disabled={busy !== ""} onClick={() => void saveOrderRoadmap()}>
                {busy === "roadmap" ? "Saving…" : "Save roadmap and portfolio"}
              </Button>
            </CardContent>
          </Card>
        </div>
        <aside className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Payments</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              {payments.map((payment) => (
                <div key={payment.id} className="rounded-md border border-border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{payment.title}</span>
                    <Badge
                      variant={isPaymentOverdue(payment) ? "destructive" : "secondary"}
                      className="capitalize"
                    >
                      {isPaymentOverdue(payment)
                        ? "overdue"
                        : payment.was_refunded
                          ? "refunded"
                          : label(payment.status)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    ${Number(payment.amount_usd).toFixed(2)} USD · Due{" "}
                    {payment.due_date ?? "not set"}
                  </p>
                  {payment.status === "to_verify" && (
                    <Button
                      className="mt-3"
                      size="sm"
                      disabled={busy !== ""}
                      onClick={() => void markPaid(payment)}
                    >
                      {busy === payment.id ? "Saving…" : "Mark paid"}
                    </Button>
                  )}
                  {payment.status === "due" && (
                    <Button
                      className="mt-3"
                      size="sm"
                      variant="outline"
                      disabled={busy !== ""}
                      onClick={() => void markPaid(payment)}
                    >
                      Mark paid
                    </Button>
                  )}
                  {payment.status === "paid" && payment.paid_at && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Paid {new Date(payment.paid_at).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ))}
              {!payments.length && (
                <p className="text-sm text-muted-foreground">No payments for this order yet.</p>
              )}
              <form
                className="mt-2 grid gap-3 border-t border-border pt-4"
                onSubmit={(event) => void addPayment(event)}
              >
                <h4 className="font-semibold">Add payment</h4>
                <label className="grid gap-1.5 text-sm">
                  Title
                  <Input
                    required
                    maxLength={120}
                    value={paymentTitle}
                    onChange={(event) => setPaymentTitle(event.target.value)}
                  />
                </label>
                <label className="grid gap-1.5 text-sm">
                  Description
                  <Textarea
                    rows={2}
                    maxLength={1000}
                    value={paymentDescription}
                    onChange={(event) => setPaymentDescription(event.target.value)}
                  />
                </label>
                <label className="grid gap-1.5 text-sm">
                  Amount (USD)
                  <Input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={paymentAmount}
                    onChange={(event) => setPaymentAmount(event.target.value)}
                  />
                </label>
                <label className="grid gap-1.5 text-sm">
                  Due date
                  <Input
                    required
                    type="date"
                    min={today()}
                    value={paymentDueDate}
                    onChange={(event) => setPaymentDueDate(event.target.value)}
                  />
                </label>
                <label className="grid gap-1.5 text-sm">
                  Payment link (optional)
                  <Input
                    type="url"
                    value={paymentUrl}
                    onChange={(event) => setPaymentUrl(event.target.value)}
                    placeholder="https://"
                  />
                </label>
                <Button type="submit" disabled={busy !== ""}>
                  {busy === "payment" ? "Adding…" : "Add payment"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </aside>
      </section>
    </main>
  );
}

function updateStage(timeline: Timeline, stageIndex: number, patch: Partial<Stage>): Timeline {
  return {
    stages: timeline.stages.map((stage, index) =>
      index === stageIndex ? { ...stage, ...patch } : stage,
    ),
  };
}

function updateTask(
  timeline: Timeline,
  stageIndex: number,
  taskIndex: number,
  patch: Partial<Stage["tasks"][number]>,
): Timeline {
  return {
    stages: timeline.stages.map((stage, index) =>
      index === stageIndex
        ? {
            ...stage,
            tasks: stage.tasks.map((task, taskPosition) =>
              taskPosition === taskIndex ? { ...task, ...patch } : task,
            ),
          }
        : stage,
    ),
  };
}

function newStage(): Stage {
  return { title: "New stage", icon: "discovery", note: "", tasks: [] };
}

function PaymentsPage({
  payments,
  orders,
  loading,
  onRefresh,
}: {
  payments: Payment[];
  orders: Map<string, Order>;
  loading: boolean;
  onRefresh: () => Promise<void>;
}) {
  const updatePayment = useServerFn(setPaymentStatus);
  const [filter, setFilter] = useState<"overdue" | "due" | "to_verify" | "paid">("overdue");
  const [busy, setBusy] = useState("");
  const rows = payments.filter((payment) => {
    if (filter === "overdue") return isPaymentOverdue(payment);
    return payment.status === filter && (filter !== "due" || !isPaymentOverdue(payment));
  });

  async function markPaid(paymentId: string) {
    if (busy) return;
    setBusy(paymentId);
    try {
      await updatePayment({ data: { token: await adminToken(), paymentId, status: "paid" } });
      toast.success("Payment marked paid.");
      await onRefresh();
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-7 md:px-8">
      <header>
        <p className="eyebrow">Order management</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Payments</h2>
      </header>
      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Filter payments">
        {(["overdue", "due", "to_verify", "paid"] as const).map((value) => (
          <Button
            key={value}
            role="tab"
            aria-selected={filter === value}
            variant={filter === value ? "secondary" : "ghost"}
            onClick={() => setFilter(value)}
          >
            {value === "to_verify" ? "To verify" : label(value)}
          </Button>
        ))}
      </div>
      {loading ? (
        <p className="mt-5 text-sm text-muted-foreground">Loading payments…</p>
      ) : rows.length ? (
        <ul className="mt-4 grid gap-3">
          {rows.map((payment) => {
            const order = orders.get(payment.order_id);
            return (
              <li key={payment.id}>
                <Card className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{payment.title}</span>
                      <Badge
                        variant={isPaymentOverdue(payment) ? "destructive" : "secondary"}
                        className="capitalize"
                      >
                        {isPaymentOverdue(payment) ? "overdue" : label(payment.status)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {order?.display_id ?? "Order"} · {order?.contact_name ?? "Client"} ·{" "}
                      {order?.contact_email}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      ${Number(payment.amount_usd).toFixed(2)} USD · Due{" "}
                      {payment.due_date ?? "not set"}
                      {payment.paid_at
                        ? ` · Paid ${new Date(payment.paid_at).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>
                  {payment.status !== "paid" && (
                    <Button disabled={Boolean(busy)} onClick={() => void markPaid(payment.id)}>
                      {busy === payment.id ? "Saving…" : "Mark paid"}
                    </Button>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-5 rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground">
          No payments in this tab.
        </p>
      )}
    </main>
  );
}

function ClientsPage({
  clients,
  orders,
  payments,
  loading,
}: {
  clients: Client[];
  orders: Order[];
  payments: Payment[];
  loading: boolean;
}) {
  const inviteClient = useServerFn(createClientAccount);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const selected = clients.find((client) => client.id === selectedId);
  const visible = clients.filter((client) =>
    `${client.full_name} ${client.email}`.toLowerCase().includes(query.toLowerCase()),
  );

  async function sendInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await inviteClient({ data: { token: await adminToken(), email: inviteEmail } });
      toast.success("Invitation sent by email.");
      setInviteEmail("");
      setInviteOpen(false);
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy(false);
    }
  }

  if (selected) {
    const clientOrders = orders.filter((order) => order.user_id === selected.id);
    const clientPayments = payments.filter((payment) =>
      clientOrders.some((order) => order.id === payment.order_id),
    );
    return (
      <main className="mx-auto max-w-6xl px-5 py-7 md:px-8">
        <Button variant="ghost" size="sm" onClick={() => setSelectedId("")}>
          <ArrowLeft aria-hidden /> Clients
        </Button>
        <header className="mt-5">
          <p className="eyebrow">Client</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">
            {selected.full_name || selected.email}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">{selected.email}</p>
        </header>
        <section className="mt-7">
          <h3 className="text-xl font-semibold">Orders</h3>
          {clientOrders.length ? (
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {clientOrders.map((order) => (
                <li key={order.id}>
                  <Card className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-primary">{order.display_id}</span>
                      <Badge variant="secondary" className="capitalize">
                        {label(order.status)}
                      </Badge>
                    </div>
                    <p className="mt-2 font-medium">{order.service_name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {order.quoted_amount_usd == null
                        ? "Not quoted"
                        : `$${Number(order.quoted_amount_usd).toFixed(2)} USD`}
                    </p>
                  </Card>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No orders yet.</p>
          )}
        </section>
        <section className="mt-7">
          <h3 className="text-xl font-semibold">Payments</h3>
          {clientPayments.length ? (
            <ul className="mt-3 grid gap-2">
              {clientPayments.map((payment) => (
                <li
                  key={payment.id}
                  className="flex flex-wrap justify-between gap-2 rounded-md border border-border bg-card p-3 text-sm"
                >
                  <span>
                    {payment.title} ·{" "}
                    {orders.find((order) => order.id === payment.order_id)?.display_id}
                  </span>
                  <span>
                    ${Number(payment.amount_usd).toFixed(2)} ·{" "}
                    <span className="capitalize">{label(payment.status)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No payments yet.</p>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-7 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Relationships</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">Clients</h2>
        </div>
        <Button onClick={() => setInviteOpen(true)}>
          <Plus aria-hidden /> Invite client
        </Button>
      </header>
      <label className="relative mt-6 block max-w-lg">
        <Search
          className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          className="pl-9"
          placeholder="Search clients"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {loading ? (
        <p className="mt-5 text-sm text-muted-foreground">Loading clients…</p>
      ) : visible.length ? (
        <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-card">
          {visible.map((client) => {
            const orderCount = orders.filter((order) => order.user_id === client.id).length;
            const paymentCount = payments.filter((payment) =>
              orders.some((order) => order.user_id === client.id && order.id === payment.order_id),
            ).length;
            return (
              <li key={client.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-secondary/40"
                  onClick={() => setSelectedId(client.id)}
                >
                  <span>
                    <span className="block font-medium">{client.full_name || client.email}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{client.email}</span>
                  </span>
                  <span className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span>{orderCount} orders</span>
                    <span>{paymentCount} payments</span>
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-5 rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground">
          No clients match your search.
        </p>
      )}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite a client</DialogTitle>
            <DialogDescription>
              They’ll receive an email invitation to create an account and view their orders.
            </DialogDescription>
          </DialogHeader>
          <form
            id="client-invite-form"
            className="grid gap-4"
            onSubmit={(event) => void sendInvite(event)}
          >
            <label className="grid gap-1.5 text-sm font-medium">
              Email address
              <Input
                type="email"
                autoComplete="email"
                required
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
              />
            </label>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button form="client-invite-form" type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send invite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function Catalog({
  content,
}: {
  content: { catalog: ReactNode; packages: ReactNode; quick: ReactNode; artwork: ReactNode };
}) {
  const [tab, setTab] = useState<CatalogTab>("services");
  const panels: Record<CatalogTab, ReactNode> = {
    services: content.catalog,
    packages: content.packages,
    quick: content.quick,
    artwork: content.artwork,
  };
  return (
    <main className="mx-auto max-w-6xl px-5 py-7 md:px-8">
      <p className="eyebrow">Manage content</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight">Catalog</h2>
      <div
        className="mt-5 flex flex-wrap gap-1 border-b border-border pb-2"
        role="tablist"
        aria-label="Catalog sections"
      >
        {(["services", "packages", "quick", "artwork"] as const).map((value) => (
          <Button
            key={value}
            role="tab"
            aria-selected={tab === value}
            variant={tab === value ? "secondary" : "ghost"}
            onClick={() => setTab(value)}
          >
            {value === "quick"
              ? "Quick content"
              : value === "artwork"
                ? "GitHub artwork"
                : value[0]!.toUpperCase() + value.slice(1)}
          </Button>
        ))}
      </div>
      <div className="py-5">{panels[tab]}</div>
    </main>
  );
}
