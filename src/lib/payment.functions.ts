import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { paymentStatusUpdate } from "./payments";

export const createPaymentItem = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string(),
        orderId: z.string().uuid(),
        title: z.string().trim().min(1).max(120),
        description: z.string().trim().max(1000).default(""),
        amountUsd: z.number().positive().max(1000000),
        dueDate: z.iso.date(),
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
    const { count, error: countError } = await admin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("order_id", data.orderId);
    if (countError) throw new Error("The existing payments couldn't be checked.");
    const { error } = await admin.from("payments").insert({
      order_id: data.orderId,
      title: data.title,
      description: data.description,
      amount_usd: data.amountUsd,
      status: "due",
      due_date: data.dueDate,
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
        status: z.enum(["due", "paid"]),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin.server");
    const admin = await requireAdmin(data.token);
    const { data: updated, error } = await admin
      .from("payments")
      .update(paymentStatusUpdate(data.status))
      .eq("id", data.paymentId)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!updated) throw new Error("The payment wasn't found.");
    return { ok: true };
  });
