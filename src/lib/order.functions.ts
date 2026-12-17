import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { verifyTurnstile } from "./turnstile.server";

const orderSchema = z.object({
  idempotencyKey: z.uuid(),
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(200),
  serviceId: z.string().uuid().optional(),
  packageSlug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80)
    .optional(),
  serviceName: z.string().trim().min(1).max(120),
  brief: z.string().trim().min(10).max(2000),
  links: z.string().trim().max(1000).optional().default(""),
  turnstileToken: z.string().max(5000).optional().default(""),
});

export type CreateOrderResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not_configured" | "invalid_captcha" | "error"; message: string };

const authenticatedOrderSchema = z.object({
  accessToken: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(200),
  serviceName: z.string().trim().min(1).max(120),
  packageSlug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80)
    .optional(),
  brief: z.string().trim().min(10).max(2000),
  links: z.string().trim().max(1000).optional().default(""),
});

export const createAuthenticatedOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => authenticatedOrderSchema.parse(input))
  .handler(async ({ data }): Promise<CreateOrderResult> => {
    const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
    const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !serviceKey) {
      return { ok: false, reason: "error", message: "Order storage isn't connected yet." };
    }

    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await admin.auth.getUser(data.accessToken);
    const user = authData.user;
    if (authError || !user?.email_confirmed_at) {
      return { ok: false, reason: "error", message: "Sign in again to continue." };
    }

    const since = new Date(Date.now() - 10 * 60_000).toISOString();
    const { count, error: countError } = await admin
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", since);
    if (countError) {
      return { ok: false, reason: "error", message: "The order limit couldn't be checked." };
    }
    if ((count ?? 0) >= 3) {
      return {
        ok: false,
        reason: "error",
        message: "You've submitted a few orders recently. Please wait a few minutes.",
      };
    }

    let orderServiceName = data.serviceName;
    let packageId: string | null = null;
    let quotedAmountUsd: number | null = null;
    if (data.packageSlug) {
      const { data: selectedPackage, error: packageError } = await admin
        .from("packages")
        .select("id,name,final_price_usd")
        .eq("slug", data.packageSlug)
        .eq("active", true)
        .maybeSingle();
      if (packageError || !selectedPackage) {
        return { ok: false, reason: "error", message: "That package is no longer available." };
      }
      orderServiceName = selectedPackage.name;
      packageId = selectedPackage.id;
      quotedAmountUsd = Number(selectedPackage.final_price_usd);
    }

    const { data: row, error } = await admin
      .from("orders")
      .insert({
        contact_email: data.email,
        contact_name: data.name,
        email: data.email,
        user_id: user.id,
        package_id: packageId,
        quoted_amount_usd: quotedAmountUsd,
        service_name: orderServiceName,
        brief_summary: data.brief,
        brief_detail: { links: data.links, created_via: "authenticated_portal" },
        note: data.brief,
        status: "review",
        email_verified: true,
      })
      .select("id")
      .single();
    if (error || !row) {
      console.error("Authenticated order insert failed", error);
      return { ok: false, reason: "error", message: "Something went wrong saving your order." };
    }
    return { ok: true, id: row.id };
  });

async function sha256(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });

export const createGuestOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => orderSchema.parse(input))
  .handler(async ({ data }): Promise<CreateOrderResult> => {
    const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
    const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !serviceKey) {
      return {
        ok: false,
        reason: "not_configured",
        message: "Order storage isn't connected yet.",
      };
    }

    const req = getRequest();
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const turnstile = await verifyTurnstile(data.turnstileToken, ip);
    if (!turnstile.ok) {
      return {
        ok: false,
        reason: turnstile.reason,
        message:
          turnstile.reason === "not_configured"
            ? "Secure checkout isn't configured yet. Please contact us."
            : "The security check failed. Please try again.",
      };
    }

    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let orderServiceName = data.serviceName;
    let packageId: string | null = null;
    let quotedAmountUsd: number | null = null;
    if (data.packageSlug) {
      const { data: selectedPackage, error: packageError } = await admin
        .from("packages")
        .select("id,name,final_price_usd")
        .eq("slug", data.packageSlug)
        .eq("active", true)
        .maybeSingle();
      if (packageError || !selectedPackage) {
        console.error("Guest package order validation failed", packageError);
        return {
          ok: false,
          reason: "error",
          message: "That package is no longer available. Refresh the packages page and try again.",
        };
      }
      orderServiceName = selectedPackage.name;
      packageId = selectedPackage.id;
      quotedAmountUsd = Number(selectedPackage.final_price_usd);
    }

    const ipHash = await sha256(`${ip || "unknown"}:${process.env["RATE_LIMIT_SALT"] || "hm"}`);

    const { data: row, error } = await admin
      .from("orders")
      .insert({
        idempotency_key: data.idempotencyKey,
        contact_email: data.email,
        contact_name: data.name,
        email: data.email,
        service_id: data.serviceId ?? null,
        package_id: packageId,
        quoted_amount_usd: quotedAmountUsd,
        service_name: orderServiceName,
        brief_summary: data.brief,
        brief_detail: {
          links: data.links,
          ip_hash: ipHash,
          idempotency_hash: await sha256(
            JSON.stringify({
              name: data.name,
              email: data.email,
              serviceId: data.serviceId ?? null,
              packageId,
              serviceName: orderServiceName,
              brief: data.brief,
              links: data.links,
            }),
          ),
          ...(data.packageSlug ? { package_slug: data.packageSlug } : {}),
        },
        note: data.brief,
        status: "review",
        email_verified: false,
      })
      .select("id")
      .single();
    if (error || !row) {
      if (error?.code === "23505") {
        const { data: existing, error: existingError } = await admin
          .from("orders")
          .select("id,brief_detail")
          .eq("idempotency_key", data.idempotencyKey)
          .maybeSingle();
        if (existingError) {
          console.error("Could not check the existing guest order", existingError);
          return {
            ok: false,
            reason: "error",
            message: "The order may already be saved. Check your email before trying again.",
          };
        }
        const expectedHash = await sha256(
          JSON.stringify({
            name: data.name,
            email: data.email,
            serviceId: data.serviceId ?? null,
            packageId,
            serviceName: orderServiceName,
            brief: data.brief,
            links: data.links,
          }),
        );
        if (existing?.brief_detail?.idempotency_hash === expectedHash) {
          return { ok: true, id: existing.id };
        }
        return {
          ok: false,
          reason: "error",
          message: "This order request was already used. Refresh the page and try again.",
        };
      }
      console.error("Guest order insert failed", error);
      return { ok: false, reason: "error", message: "Something went wrong saving your order." };
    }

    const resendKey = process.env["RESEND_API_KEY"];
    if (resendKey) {
      const origin = new URL(process.env["SITE_URL"] || "https://haidermohsin.com").origin;
      const link = await admin.auth.admin.generateLink({
        type: "magiclink",
        email: data.email,
        options: { redirectTo: `${origin}/app` },
      });
      const claimUrl = link.data?.properties?.action_link;
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env["NOTIFY_EMAIL_FROM"] || "Haider Mohsin <orders@haidermohsin.com>",
          to: [data.email],
          subject: "Review your haidermohsin.com order",
          html: `<p>Hi ${escapeHtml(data.name)},</p><p>Your request for <b>${escapeHtml(orderServiceName)}</b> is saved for review.</p>${quotedAmountUsd === null ? "" : `<p>Package list price: $${quotedAmountUsd.toFixed(2)} USD. The amount is not a payment request; scope and payment are confirmed after review.</p>`}<p><a href="${escapeHtml(`${origin}/order/${row.id}`)}">Review your request</a></p>${claimUrl ? `<p><a href="${escapeHtml(claimUrl)}">Verify your email and claim this order</a></p>` : ""}`,
        }),
      });
    }

    return { ok: true, id: row.id };
  });

export type GuestOrderView = {
  id: string;
  contact_name: string;
  service_name: string;
  brief_summary: string;
  status: string;
  quoted_amount_usd: number | null;
  payments: Array<{
    id: string;
    title: string;
    description: string;
    amount_usd: number;
    status: string;
    payment_url: string | null;
  }>;
};

export const getGuestOrder = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
    const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !serviceKey) return null;
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: row } = await admin
      .from("orders")
      .select("id,contact_name,service_name,brief_summary,status,quoted_amount_usd")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) return null;
    const { data: paymentRows } = await admin
      .from("payments")
      .select("id,title,description,amount_usd,status,payment_url")
      .eq("order_id", data.id)
      .order("due_order", { ascending: true });
    return {
      ...(row as Omit<GuestOrderView, "payments">),
      quoted_amount_usd: row.quoted_amount_usd == null ? null : Number(row.quoted_amount_usd),
      payments: (paymentRows ?? []) as GuestOrderView["payments"],
    };
  });
