import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const createPaymentItem = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string(),
        orderId: z.string().uuid(),
        title: z.string().trim().min(1).max(120),
        description: z.string().trim().max(1000).default(""),
        amountUsd: z.number().positive().max(1000000),
        status: z.enum(["queued", "due"]).default("queued"),
        paymentUrl: z
          .union([z.literal(""), z.url()])
          .optional()
          .default(""),
        providerRef: z.string().max(200).optional().default(""),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin.server");
    const admin = await requireAdmin(data.token);
    const { count } = await admin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("order_id", data.orderId);
    const { error } = await admin.from("payments").insert({
      order_id: data.orderId,
      title: data.title,
      description: data.description,
      amount_usd: data.amountUsd,
      status: data.status,
      provider: "manual-payoneer",
      provider_ref: data.providerRef || null,
      payment_url: data.paymentUrl || null,
      due_order: (count ?? 0) + 1,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setPaymentStatus = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string(),
        paymentId: z.string().uuid(),
        status: z.enum(["queued", "due", "paid", "refunded"]),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin.server");
    const admin = await requireAdmin(data.token);
    const update =
      data.status === "paid"
        ? { status: data.status, paid_at: new Date().toISOString() }
        : data.status === "refunded"
          ? { status: data.status, paid_at: null }
          : { status: data.status, paid_at: null };
    const { error } = await admin.from("payments").update(update).eq("id", data.paymentId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
