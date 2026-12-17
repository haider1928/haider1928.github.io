import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertOrderOwner, isAllowedOrderTransition, type OrderStatus } from "./orders.domain";
import { overall, statusFor, STAGE_ICONS, type Timeline } from "./portal";

const timelineSchema = z.object({
  stages: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(80),
        icon: z.enum(STAGE_ICONS),
        note: z.string().max(300).default(""),
        tasks: z
          .array(z.object({ title: z.string().trim().min(1).max(140), done: z.boolean() }))
          .max(20),
      }),
    )
    .max(12),
});

async function getClientOrder(accessToken: string, orderId: string) {
  const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !serviceKey) throw new Error("The client portal isn't connected on the server.");

  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await admin.auth.getUser(accessToken);
  const user = authData.user;
  if (authError || !user?.email_confirmed_at)
    throw new Error("Your session expired. Sign in again.");

  const { data: order, error } = await admin
    .from("orders")
    .select("id,user_id,status")
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw new Error("The order couldn't be verified.");
  assertOrderOwner(order, user.id);
  return { admin, order };
}

export const acceptOrderQuote = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ accessToken: z.string().min(1), orderId: z.uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { admin, order } = await getClientOrder(data.accessToken, data.orderId);
    if (order.status !== "quoted" || !isAllowedOrderTransition("quoted", "accepted")) {
      throw new Error("This quote isn't waiting for acceptance.");
    }

    const { data: updated, error } = await admin
      .from("orders")
      .update({ status: "accepted" })
      .eq("id", order.id)
      .eq("user_id", order.user_id)
      .eq("status", "quoted")
      .select("id")
      .maybeSingle();
    if (error) throw new Error("The quote couldn't be accepted.");
    if (!updated) throw new Error("The order changed. Refresh and try again.");
    return { ok: true };
  });

export const completeOrderReview = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ accessToken: z.string().min(1), orderId: z.uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { admin, order } = await getClientOrder(data.accessToken, data.orderId);
    if (order.status !== "review" || !isAllowedOrderTransition("review", "completed")) {
      throw new Error("This order isn't waiting for your review.");
    }

    const { data: updated, error } = await admin
      .from("orders")
      .update({ status: "completed" })
      .eq("id", order.id)
      .eq("user_id", order.user_id)
      .eq("status", "review")
      .select("id")
      .maybeSingle();
    if (error) throw new Error("The review couldn't be saved.");
    if (!updated) throw new Error("The order changed. Refresh and try again.");
    return { ok: true };
  });

export const cancelClientOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ accessToken: z.string().min(1), orderId: z.uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { admin, order } = await getClientOrder(data.accessToken, data.orderId);
    if (!isAllowedOrderTransition(order.status as OrderStatus, "cancelled")) {
      throw new Error("This order can no longer be cancelled.");
    }

    const { data: updated, error } = await admin
      .from("orders")
      .update({ status: "cancelled" })
      .eq("id", order.id)
      .eq("user_id", order.user_id)
      .eq("status", order.status)
      .select("refund_to_settle")
      .maybeSingle();
    if (error) throw new Error("The order couldn't be cancelled.");
    if (!updated) throw new Error("The order changed. Refresh and try again.");
    return { ok: true, refundToSettle: updated.refund_to_settle === true };
  });

export const clientMarkPaymentToVerify = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ accessToken: z.string().min(1), paymentId: z.uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
    const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !serviceKey) throw new Error("The client portal isn't connected on the server.");
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await admin.auth.getUser(data.accessToken);
    const user = authData.user;
    if (authError || !user?.email_confirmed_at)
      throw new Error("Your session expired. Sign in again.");

    const { data: payment, error } = await admin
      .from("payments")
      .select("id,order_id,status")
      .eq("id", data.paymentId)
      .maybeSingle();
    if (error) throw new Error("The payment couldn't be verified.");
    if (!payment || payment.status !== "due")
      throw new Error("This payment isn't awaiting payment.");
    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("user_id,status")
      .eq("id", payment.order_id)
      .maybeSingle();
    if (orderError) throw new Error("The order couldn't be verified.");
    assertOrderOwner(order, user.id);
    if (order.status === "cancelled") throw new Error("Cancelled orders can't accept payments.");

    const { data: updated, error: updateError } = await admin
      .from("payments")
      .update({ status: "to_verify" })
      .eq("id", payment.id)
      .eq("order_id", payment.order_id)
      .eq("status", "due")
      .select("id")
      .maybeSingle();
    if (updateError) throw new Error("Your payment notice couldn't be saved.");
    if (!updated) throw new Error("The payment changed. Refresh and try again.");
    return { ok: true };
  });

export const setAdminOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string().min(1),
        orderId: z.uuid(),
        status: z.enum([
          "requested",
          "quoted",
          "accepted",
          "awaiting_payment",
          "in_progress",
          "review",
          "completed",
          "cancelled",
        ]),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin.server");
    const admin = await requireAdmin(data.token);
    const { data: order, error: readError } = await admin
      .from("orders")
      .select("id,status")
      .eq("id", data.orderId)
      .maybeSingle();
    if (readError) throw new Error("The order couldn't be loaded.");
    if (!order) throw new Error("The order wasn't found.");
    if (
      order.status !== data.status &&
      !isAllowedOrderTransition(order.status as OrderStatus, data.status)
    ) {
      throw new Error(`The transition from ${order.status} to ${data.status} isn't allowed.`);
    }
    if (data.status === "quoted") {
      const { data: quote, error: quoteError } = await admin
        .from("orders")
        .select("quoted_amount_usd")
        .eq("id", data.orderId)
        .maybeSingle();
      if (quoteError) throw new Error("The quote couldn't be checked.");
      if (quote?.quoted_amount_usd == null)
        throw new Error("Set a quote before moving this order.");
    }

    const { data: updated, error } = await admin
      .from("orders")
      .update({ status: data.status })
      .eq("id", order.id)
      .eq("status", order.status)
      .select("id")
      .maybeSingle();
    if (error) throw new Error("The order status couldn't be updated.");
    if (!updated) throw new Error("The order changed. Refresh and try again.");
    return { ok: true };
  });

export const setAdminOrderQuote = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string().min(1),
        orderId: z.uuid(),
        amountUsd: z.number().min(0).max(1_000_000),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin.server");
    const admin = await requireAdmin(data.token);
    const { data: order, error: readError } = await admin
      .from("orders")
      .select("id,status")
      .eq("id", data.orderId)
      .maybeSingle();
    if (readError) throw new Error("The order couldn't be loaded.");
    if (!order || !["requested", "quoted"].includes(order.status)) {
      throw new Error("A quote can only be set on a requested or quoted order.");
    }

    const { data: updated, error } = await admin
      .from("orders")
      .update({ quoted_amount_usd: data.amountUsd, status: "quoted" })
      .eq("id", order.id)
      .eq("status", order.status)
      .select("id")
      .maybeSingle();
    if (error) throw new Error("The quote couldn't be saved.");
    if (!updated) throw new Error("The order changed. Refresh and try again.");
    return { ok: true };
  });

export const saveOrderRoadmap = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string().min(1),
        orderId: z.uuid(),
        timeline: timelineSchema,
        title: z.string().trim().min(1).max(120),
        summary: z.string().trim().max(2000).default(""),
        thumbnailUrl: z.union([z.literal(""), z.url()]).default(""),
        demoUrl: z.union([z.literal(""), z.url()]).default(""),
        showPublic: z.boolean(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin.server");
    const admin = await requireAdmin(data.token);
    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("id,contact_email,service_name")
      .eq("id", data.orderId)
      .maybeSingle();
    if (orderError) throw new Error("The order couldn't be loaded.");
    if (!order) throw new Error("The order wasn't found.");

    const timeline = data.timeline as Timeline;
    const { error } = await admin.from("client_projects").upsert(
      {
        order_id: order.id,
        client_email: order.contact_email,
        title: data.title,
        summary: data.summary,
        thumbnail_url: data.thumbnailUrl || null,
        demo_url: data.demoUrl || null,
        timeline,
        progress: overall(timeline),
        status: statusFor(overall(timeline)),
        show_public: data.showPublic,
      },
      { onConflict: "order_id" },
    );
    if (error) throw new Error("The order roadmap couldn't be saved.");
    return { ok: true };
  });
