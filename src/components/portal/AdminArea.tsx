import { useCallback, useEffect, useState } from "react";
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
import type { Payment } from "@/lib/payments";
import { TimelineView } from "./Timeline";

const input = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm";
const button =
  "h-10 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

async function token() {
  const { data } = await getSupabase()!.auth.getSession();
  return data.session?.access_token ?? "";
}

export function AdminArea({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState("Requests");
  useEffect(() => {
    getSupabase()!
      .rpc("is_admin")
      .then(({ data }) => setAdmin(data === true));
  }, []);
  if (admin === null) return <p className="p-8">Checking access…</p>;
  if (!admin)
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <p>This account isn't an admin.</p>
        <button className={`${button} mt-4`} onClick={() => getSupabase()!.auth.signOut()}>
          Sign out
        </button>
      </div>
    );
  return (
    <>
      <div className="mx-auto flex max-w-6xl gap-2 px-4 pt-6" role="tablist">
        {["Requests", "Projects", "Clients & orders"].map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-md border px-3 py-2 text-sm ${tab === t ? "border-primary text-primary" : ""}`}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Requests" && children}
      {tab === "Projects" && <Projects />}
      {tab === "Clients & orders" && <ClientsOrders />}
    </>
  );
}

const blank: Omit<ClientProject, "id"> = {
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
  const [p, setP] = useState<Omit<ClientProject, "id"> & { id?: string }>(blank);
  const [update, setUpdate] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await sb
      .from("client_projects")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) toast.error(`${error.message}. Have you run supabase/setup.sql?`);
    setList((data ?? []) as ClientProject[]);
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
        <input
          className={input}
          placeholder="Project title"
          aria-label="Project title"
          required
          value={p.title}
          onChange={(e) => set({ title: e.target.value })}
        />
        <input
          className={input}
          type="email"
          placeholder="Client email"
          aria-label="Client email"
          value={p.client_email}
          onChange={(e) => set({ client_email: e.target.value })}
        />
        <textarea
          className={`${input} h-20 py-2`}
          placeholder="Short summary (public if shown on the site)"
          aria-label="Summary"
          value={p.summary}
          onChange={(e) => set({ summary: e.target.value })}
        />
        <input
          className={input}
          type="url"
          placeholder="Demo link (optional)"
          aria-label="Demo link"
          value={p.demo_url ?? ""}
          onChange={(e) => set({ demo_url: e.target.value })}
        />
        <input
          className={input}
          type="url"
          placeholder="Thumbnail URL, or upload below"
          aria-label="Thumbnail URL"
          value={p.thumbnail_url ?? ""}
          onChange={(e) => set({ thumbnail_url: e.target.value })}
        />
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label="Upload thumbnail"
          onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={p.show_public}
            onChange={(e) => set({ show_public: e.target.checked })}
          />
          Show on home page and portfolio (ask your client first)
        </label>
        <textarea
          className={`${input} h-24 py-2`}
          placeholder="Tell the AI what happened, e.g. 'Design approved, menu page built, payments not started'"
          aria-label="Progress update for the AI"
          value={update}
          onChange={(e) => setUpdate(e.target.value)}
        />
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
        <input
          className={input}
          type="email"
          placeholder="Client email"
          aria-label="Client email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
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
          <select
            className={input}
            aria-label="Order"
            required
            value={paymentOrderId}
            onChange={(event) => setPaymentOrderId(event.target.value)}
          >
            <option value="">Choose order</option>
            {orders.map((order) => (
              <option key={order.id} value={order.id}>
                {order.service_name} · {order.email}
              </option>
            ))}
          </select>
          <input
            className={input}
            aria-label="Payment title"
            placeholder="Deposit / milestone"
            required
            value={paymentTitle}
            onChange={(event) => setPaymentTitle(event.target.value)}
          />
          <input
            className={input}
            aria-label="Amount in USD"
            type="number"
            min="1"
            step="0.01"
            placeholder="Amount USD"
            required
            value={paymentAmount}
            onChange={(event) => setPaymentAmount(event.target.value)}
          />
          <input
            className={input}
            aria-label="Payoneer payment request URL"
            type="url"
            placeholder="https://..."
            value={paymentUrl}
            onChange={(event) => setPaymentUrl(event.target.value)}
          />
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
                      <select
                        className="h-8 rounded-md border bg-card px-2"
                        aria-label={`${payment.title} status`}
                        value={payment.status}
                        onChange={async (event) => {
                          try {
                            await setPaymentStatus({
                              data: {
                                token: await token(),
                                paymentId: payment.id,
                                status: event.target.value as Payment["status"],
                              },
                            });
                            void load();
                          } catch (err) {
                            toast.error(message(err));
                          }
                        }}
                      >
                        {["queued", "due", "paid", "refunded"].map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </span>
                  ))}
              </span>
              <select
                className="h-9 rounded-md border bg-card px-2"
                aria-label="Order status"
                value={o.status}
                onChange={async (e) => {
                  const { error } = await sb
                    .from("orders")
                    .update({ status: e.target.value })
                    .eq("id", o.id);
                  if (error) toast.error(error.message);
                  void load();
                }}
              >
                {[
                  "review",
                  "awaiting_payment",
                  "in_progress",
                  "delivered",
                  "cancelled",
                  "new",
                  "accepted",
                  "paid",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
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
                        className="h-10 rounded-md border border-input px-4 text-sm font-semibold hover:bg-secondary disabled:opacity-50"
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
