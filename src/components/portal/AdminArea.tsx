import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Code2, FileText, FolderKanban, Inbox, PackageOpen, Users } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase";
import {
  overall,
  statusFor,
  type ClientOrderRequest,
  type ClientProject,
  type Order,
} from "@/lib/portal";
import { createClientAccount, draftTimeline } from "@/lib/portal.functions";
import { createPaymentItem, setPaymentStatus } from "@/lib/payment.functions";
import type { Payment, PaymentStatus } from "@/lib/payments";
import { TimelineView } from "./Timeline";
import { WorkspaceShell, type WorkspaceNavItem } from "./WorkspaceShell";
import { StatusChangeDialog } from "./StatusChangeDialog";

const input = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm";
const button =
  "h-10 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

async function token() {
  const { data } = await getSupabase()!.auth.getSession();
  return data.session?.access_token ?? "";
}

const adminNav: WorkspaceNavItem[] = [
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "clients", label: "Clients & orders", icon: Users },
  { id: "catalog", label: "Service catalog", icon: PackageOpen, section: "Content" },
  { id: "packages", label: "Packages", icon: PackageOpen, section: "Content" },
  { id: "quick", label: "Quick content", icon: FileText, section: "Content" },
  { id: "artwork", label: "GitHub artwork", icon: Code2, section: "Content" },
];

export function AdminArea({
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
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState("inbox");
  const [accessError, setAccessError] = useState("");
  useEffect(() => {
    getSupabase()!
      .rpc("is_admin")
      .then(({ data, error }) => {
        if (error) setAccessError(error.message);
        else setAdmin(data === true);
      });
  }, []);
  if (admin === null && !accessError) return <p className="p-8">Checking access…</p>;
  if (accessError)
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <p className="text-sm text-destructive">Admin access couldn't be checked: {accessError}</p>
      </div>
    );
  if (!admin)
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <p>This account isn't an admin.</p>
        <button className={`${button} mt-4`} onClick={() => void getSupabase()!.auth.signOut()}>
          Sign out
        </button>
      </div>
    );
  return (
    <WorkspaceShell
      title={adminNav.find((item) => item.id === tab)?.label ?? "Inbox"}
      name={name}
      email={email}
      nav={adminNav}
      active={tab}
      onNavigate={setTab}
      onSignOut={() => void getSupabase()!.auth.signOut()}
      switchTo={{ label: "Client workspace", href: "/app" }}
    >
      <div className="h-full overflow-y-auto">
        {tab === "inbox" && (
          <div className="mx-auto max-w-6xl space-y-8 px-5 py-7 md:px-8">
            {children}
            <InboxOrders onOpenClients={() => setTab("clients")} />
          </div>
        )}
        {tab === "projects" && <Projects />}
        {tab === "clients" && <ClientsOrders />}
        {tab === "catalog" && (
          <div className="mx-auto max-w-6xl px-5 py-7 md:px-8">{content.catalog}</div>
        )}
        {tab === "packages" && (
          <div className="mx-auto max-w-6xl px-5 py-7 md:px-8">{content.packages}</div>
        )}
        {tab === "quick" && (
          <div className="mx-auto max-w-6xl px-5 py-7 md:px-8">{content.quick}</div>
        )}
        {tab === "artwork" && (
          <div className="mx-auto max-w-6xl px-5 py-7 md:px-8">{content.artwork}</div>
        )}
      </div>
    </WorkspaceShell>
  );
}

const blank: Omit<ClientProject, "id"> = {
  order_id: null,
  client_email: "",
  title: "",
  summary: "",
  thumbnail_url: "",
  demo_url: "",
  status: "planning",
  progress: 0,
  timeline: { stages: [] },
  show_public: false,
};

function Projects() {
  const sb = getSupabase()!;
  const [list, setList] = useState<ClientProject[]>([]);
  const [clients, setClients] = useState<Array<{ email: string; full_name: string }>>([]);
  const [p, setP] = useState<Omit<ClientProject, "id"> & { id?: string }>(blank);
  const [update, setUpdate] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [projectResult, clientResult] = await Promise.all([
      sb.from("client_projects").select("*").order("updated_at", { ascending: false }),
      sb.from("profiles").select("email,full_name").eq("role", "client").order("email"),
    ]);
    if (projectResult.error)
      toast.error(`${projectResult.error.message}. Have you run supabase/setup.sql?`);
    if (clientResult.error) toast.error("Existing client accounts couldn't be loaded.");
    setList((projectResult.data ?? []) as ClientProject[]);
    setClients((clientResult.data ?? []) as Array<{ email: string; full_name: string }>);
  }, [sb]);
  useEffect(() => void load(), [load]);

  const set = (patch: Partial<ClientProject>) => setP((x) => ({ ...x, ...patch }));

  async function save() {
    const progress = overall(p.timeline);
    const status = statusFor(progress);
    const row = { ...p, client_email: p.client_email.trim().toLowerCase(), progress, status };
    const { data, error } = await sb.from("client_projects").upsert(row).select().single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setP(data as ClientProject);
    toast.success("Saved.");
    void load();
  }

  async function ai() {
    setBusy(true);
    try {
      const timeline = await draftTimeline({
        data: {
          token: await token(),
          title: p.title,
          summary: p.summary,
          update,
          current: p.timeline,
        },
      });
      set({ timeline });
      setUpdate("");
      toast.success("Roadmap updated. Check it, then save.");
    } catch (e) {
      toast.error(message(e));
    }
    setBusy(false);
  }

  async function upload(file: File) {
    const path = `${crypto.randomUUID()}.${file.name.split(".").pop()}`;
    const { error } = await sb.storage.from("thumbnails").upload(path, file);
    if (error) {
      toast.error(error.message);
      return;
    }
    set({ thumbnail_url: sb.storage.from("thumbnails").getPublicUrl(path).data.publicUrl });
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[240px_1fr]">
      <ul className="grid content-start gap-2">
        <li>
          <button className={button} onClick={() => setP(blank)}>
            New project
          </button>
        </li>
        {list.map((x) => (
          <li key={x.id}>
            <button
              className={`surface w-full p-3 text-left text-sm ${p.id === x.id ? "shadow-glow" : ""}`}
              onClick={() => setP(x)}
            >
              <b className="block">{x.title}</b>
              {x.progress}% · {x.client_email || "no client"}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label className="grid gap-1.5 text-sm font-medium">
          Project title
          <input
            className={input}
            required
            value={p.title}
            onChange={(e) => set({ title: e.target.value })}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Client account
          <select
            className={input}
            value={p.client_email}
            onChange={(e) => set({ client_email: e.target.value })}
          >
            <option value="">No client assigned</option>
            {p.client_email && !clients.some((client) => client.email === p.client_email) && (
              <option value={p.client_email}>{p.client_email} (current)</option>
            )}
            {clients.map((client) => (
              <option key={client.email} value={client.email}>
                {client.full_name ? `${client.full_name} · ` : ""}
                {client.email}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Summary
          <textarea
            className={`${input} h-20 py-2 font-normal`}
            value={p.summary}
            onChange={(e) => set({ summary: e.target.value })}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Demo link (optional)
          <input
            className={input}
            type="url"
            value={p.demo_url ?? ""}
            onChange={(e) => set({ demo_url: e.target.value })}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Thumbnail URL (optional)
          <input
            className={input}
            type="url"
            value={p.thumbnail_url ?? ""}
            onChange={(e) => set({ thumbnail_url: e.target.value })}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Upload thumbnail
          <input
            className="text-sm"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={p.show_public}
            onChange={(e) => set({ show_public: e.target.checked })}
          />
          Show on home page and portfolio (ask your client first)
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Roadmap update for the AI
          <textarea
            className={`${input} h-24 py-2 font-normal`}
            value={update}
            onChange={(e) => setUpdate(e.target.value)}
          />
        </label>
        <p className="text-xs text-muted-foreground">
          Drafts use the title, summary, current roadmap and update above. You can draft before
          saving; review the generated stages, then save the project.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={button}
            disabled={busy || !update || !p.title}
            onClick={() => void ai()}
          >
            {busy ? "Working…" : "Update roadmap with AI"}
          </button>
          <button className={button}>Save project</button>
        </div>
        <TimelineView
          timeline={p.timeline}
          onToggle={(i, j) => {
            const timeline = structuredClone(p.timeline);
            const t = timeline.stages[i]!.tasks[j]!;
            t.done = !t.done;
            set({ timeline });
          }}
        />
      </form>
    </div>
  );
}

function InboxOrders({ onOpenClients }: { onOpenClients: () => void }) {
  const sb = getSupabase()!;
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await sb
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(12);
    if (error) {
      setFailed(true);
      toast.error("Orders couldn't be loaded.");
    } else {
      setFailed(false);
    }
    setOrders((data ?? []) as Order[]);
    setLoading(false);
  }, [sb]);
  useEffect(() => void load(), [load]);

  return (
    <section>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Recent orders</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            New service requests and their current status.
          </p>
        </div>
        <button type="button" className={button} onClick={onOpenClients}>
          Manage clients & orders
        </button>
      </header>
      {loading ? (
        <p className="mt-4 text-sm text-muted-foreground">Loading orders…</p>
      ) : failed ? (
        <p className="mt-4 text-sm text-destructive">Orders couldn't be loaded.</p>
      ) : !orders.length ? (
        <p className="mt-4 text-sm text-muted-foreground">No orders have been submitted.</p>
      ) : (
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {orders.map((order) => (
            <li key={order.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-medium">{order.service_name || "Service request"}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {order.contact_name} · {order.contact_email} ·{" "}
                  {new Date(order.created_at).toLocaleDateString()}
                </p>
                {(order.brief_summary || order.note) && (
                  <p className="mt-2 line-clamp-2 text-sm">{order.brief_summary || order.note}</p>
                )}
              </div>
              <div className="text-right text-sm">
                <p className="capitalize">{order.status.replaceAll("_", " ")}</p>
                {order.quoted_amount_usd != null && (
                  <p className="mt-1 text-muted-foreground">
                    ${Number(order.quoted_amount_usd).toFixed(2)} USD
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ClientsOrders() {
  const sb = getSupabase()!;
  const [email, setEmail] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [clientRequests, setClientRequests] = useState<ClientOrderRequest[]>([]);
  const [requestResponses, setRequestResponses] = useState<Record<string, string>>({});
  const [requestLoadError, setRequestLoadError] = useState(false);
  const [paymentOrderId, setPaymentOrderId] = useState("");
  const [paymentTitle, setPaymentTitle] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentUrl, setPaymentUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data } = await sb.from("orders").select("*").order("created_at", { ascending: false });
    setOrders((data ?? []) as Order[]);
    const paymentResult = await sb
      .from("payments")
      .select("*")
      .order("due_order", { ascending: true });
    setPayments((paymentResult.data ?? []) as Payment[]);
    const requestResult = await sb
      .from("client_order_requests")
      .select("*")
      .order("created_at", { ascending: false });
    setRequestLoadError(Boolean(requestResult.error));
    setClientRequests((requestResult.data ?? []) as ClientOrderRequest[]);
    setRequestResponses(
      Object.fromEntries(
        ((requestResult.data ?? []) as ClientOrderRequest[]).map((request) => [
          request.id,
          request.admin_response,
        ]),
      ),
    );
  }, [sb]);
  useEffect(() => void load(), [load]);

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-6 md:grid-cols-[320px_1fr]">
      <form
        className="grid content-start gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await createClientAccount({ data: { token: await token(), email } });
            toast.success("Invitation sent by email.");
            setEmail("");
          } catch (err) {
            toast.error(message(err));
          }
          setBusy(false);
        }}
      >
        <h2 className="text-lg font-bold">Create a client account</h2>
        <label className="grid gap-1.5 text-sm font-medium">
          Client email
          <input
            className={input}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <button className={button} disabled={busy}>
          Invite client
        </button>
      </form>
      <div>
        <h2 className="text-lg font-bold">Orders</h2>
        <form
          className="surface mt-3 grid gap-2 p-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            try {
              await createPaymentItem({
                data: {
                  token: await token(),
                  orderId: paymentOrderId,
                  title: paymentTitle,
                  amountUsd: Number(paymentAmount),
                  status: "due",
                  paymentUrl,
                },
              });
              toast.success("Payment item added.");
              setPaymentOrderId("");
              setPaymentTitle("");
              setPaymentAmount("");
              setPaymentUrl("");
              void load();
            } catch (err) {
              toast.error(message(err));
            }
            setBusy(false);
          }}
        >
          <h3 className="text-sm font-bold">Add Payoneer payment</h3>
          <label className="grid gap-1 text-xs font-medium">
            Order
            <select
              className={input}
              required
              value={paymentOrderId}
              onChange={(event) => setPaymentOrderId(event.target.value)}
            >
              <option value="">Choose order</option>
              {orders.map((order) => (
                <option key={order.id} value={order.id}>
                  {order.service_name} · {order.contact_email}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium">
            Payment title
            <input
              className={input}
              required
              value={paymentTitle}
              onChange={(event) => setPaymentTitle(event.target.value)}
            />
          </label>
          <label className="grid gap-1 text-xs font-medium">
            Amount (USD)
            <input
              className={input}
              type="number"
              min="1"
              step="0.01"
              required
              value={paymentAmount}
              onChange={(event) => setPaymentAmount(event.target.value)}
            />
          </label>
          <label className="grid gap-1 text-xs font-medium">
            Payment link (optional)
            <input
              className={input}
              type="url"
              value={paymentUrl}
              onChange={(event) => setPaymentUrl(event.target.value)}
            />
          </label>
          <button className={button} disabled={busy}>
            Add payment
          </button>
        </form>
        {!orders.length && <p className="mt-2 text-muted-foreground">No orders yet.</p>}
        <ul className="mt-3 grid gap-2">
          {orders.map((o) => (
            <li
              key={o.id}
              className="surface flex flex-wrap items-center justify-between gap-3 p-3 text-sm"
            >
              <span>
                <b className="block">{o.service_name}</b>
                {o.email} · {new Date(o.created_at).toLocaleDateString()}
                {o.note && <span className="block text-muted-foreground">{o.note}</span>}
                {payments
                  .filter((payment) => payment.order_id === o.id)
                  .map((payment) => (
                    <span key={payment.id} className="mt-2 flex items-center gap-2">
                      <span>
                        {payment.title} · ${Number(payment.amount_usd).toFixed(2)}
                      </span>
                      <StatusChangeDialog
                        label="Payment"
                        current={payment.status}
                        options={["queued", "due", "paid", "refunded"]}
                        onConfirm={async (next) => {
                          await setPaymentStatus({
                            data: {
                              token: await token(),
                              paymentId: payment.id,
                              status: next as PaymentStatus,
                            },
                          });
                          toast.success("Payment status updated.");
                          await load();
                        }}
                      />
                    </span>
                  ))}
              </span>
              <StatusChangeDialog
                label="Order"
                current={o.status}
                options={[
                  "review",
                  "awaiting_payment",
                  "in_progress",
                  "delivered",
                  "cancelled",
                  "new",
                  "accepted",
                  "paid",
                ]}
                onConfirm={async (next) => {
                  const { error } = await sb
                    .from("orders")
                    .update({ status: next as Order["status"] })
                    .eq("id", o.id);
                  if (error) throw error;
                  toast.success("Order status updated.");
                  await load();
                }}
              />
            </li>
          ))}
        </ul>
        <section className="mt-10">
          <h3 className="text-lg font-bold">Package change & cancellation requests</h3>
          {requestLoadError && (
            <p className="mt-2 text-sm text-destructive">
              Requests couldn't be loaded. Run the Batch B migration in Supabase, then refresh.
            </p>
          )}
          {!requestLoadError && !clientRequests.length && (
            <p className="mt-2 text-sm text-muted-foreground">
              No client requests are waiting for review.
            </p>
          )}
          <ul className="mt-3 grid gap-3">
            {clientRequests.map((request) => {
              const order = orders.find((item) => item.id === request.order_id);
              return (
                <li key={request.id} className="surface grid gap-3 p-4">
                  <div>
                    <p className="font-semibold">
                      {request.request_type === "cancel"
                        ? "Cancellation request"
                        : "Package change request"}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {order?.service_name || "Order"} · {order?.contact_email || "Client"} ·{" "}
                      {request.status}
                    </p>
                    {request.requested_package_slug && (
                      <p className="mt-1 text-sm">
                        Requested package: {request.requested_package_slug}
                      </p>
                    )}
                    {request.message && (
                      <p className="mt-2 whitespace-pre-wrap text-sm">{request.message}</p>
                    )}
                  </div>
                  <form
                    className="grid gap-2"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      setBusy(true);
                      const status = (event.nativeEvent as SubmitEvent).submitter;
                      const nextStatus =
                        status instanceof HTMLButtonElement ? status.value : "accepted";
                      const { error } = await sb
                        .from("client_order_requests")
                        .update({
                          status: nextStatus,
                          admin_response: requestResponses[request.id]?.trim() ?? "",
                        })
                        .eq("id", request.id);
                      if (error) toast.error(error.message);
                      else {
                        toast.success("Client request updated.");
                        void load();
                      }
                      setBusy(false);
                    }}
                  >
                    <label className="grid gap-1.5 text-sm font-medium">
                      Reply to client
                      <textarea
                        className={`${input} h-20 py-2`}
                        maxLength={1000}
                        value={requestResponses[request.id] ?? ""}
                        onChange={(event) =>
                          setRequestResponses((current) => ({
                            ...current,
                            [request.id]: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className={button}
                        disabled={busy || request.status === "accepted"}
                        name="status"
                        value="accepted"
                      >
                        Accept request
                      </button>
                      <button
                        type="submit"
                        className="h-10 rounded-md border border-input px-4 text-sm font-semibold hover:bg-secondary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                        disabled={busy || request.status === "declined"}
                        name="status"
                        value="declined"
                      >
                        Decline request
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      This records the decision and reply only. Confirm any scope, payment or
                      cancellation details with the client before changing the order.
                    </p>
                  </form>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
