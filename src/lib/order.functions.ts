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
  | {
      ok: false;
      reason: "not_configured" | "invalid_captcha" | "rate_limited" | "error";
      message: string;
    };

const authenticatedOrderSchema = z.object({
  accessToken: z.string().min(1),
  idempotencyKey: z.uuid(),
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
      console.error("Authenticated order rate limit check failed", countError);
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
    if (data.packageSlug) {
      const { data: selectedPackage, error: packageError } = await admin
        .from("packages")
        .select("id,name")
        .eq("slug", data.packageSlug)
        .eq("active", true)
        .maybeSingle();
      if (packageError || !selectedPackage) {
        return { ok: false, reason: "error", message: "That package is no longer available." };
      }
      orderServiceName = selectedPackage.name;
      packageId = selectedPackage.id;
    }

    const idempotencyHash = await sha256(
      JSON.stringify({
        userId: user.id,
        name: data.name,
        email: data.email,
        serviceName: orderServiceName,
        packageId,
        brief: data.brief,
        links: data.links,
      }),
    );
    const { data: row, error } = await admin
      .from("orders")
      .insert({
        idempotency_key: data.idempotencyKey,
        contact_email: data.email,
        contact_name: data.name,
        email: data.email,
        user_id: user.id,
        package_id: packageId,
        service_name: orderServiceName,
        brief_summary: data.brief,
        brief_detail: {
          links: data.links,
          created_via: "authenticated_portal",
          idempotency_hash: idempotencyHash,
        },
        note: data.brief,
        status: "requested",
        email_verified: true,
      })
      .select("id,display_id,created_at")
      .single();
    if (error || !row) {
      if (error?.code === "23505") {
        const { data: existing, error: existingError } = await admin
          .from("orders")
          .select("id,user_id,brief_detail")
          .eq("idempotency_key", data.idempotencyKey)
          .maybeSingle();
        if (existingError) {
          console.error("Could not check the existing authenticated order", existingError);
          return {
            ok: false,
            reason: "error",
            message: "The order may already be saved. Check your orders before trying again.",
          };
        }
        if (
          existing?.user_id === user.id &&
          existing.brief_detail?.idempotency_hash === idempotencyHash
        ) {
          return { ok: true, id: existing.id };
        }
        if (existing) {
          return {
            ok: false,
            reason: "error",
            message: "This order request was already used. Refresh and try again.",
          };
        }
      }
      console.error("Authenticated order insert failed", error);
      return { ok: false, reason: "error", message: "Something went wrong saving your order." };
    }
    try {
      const { notifyOrderOwner } = await import("./notify.server");
      const notification = await notifyOrderOwner({
        id: row.id,
        orderNumber: row.display_id,
        name: data.name,
        email: data.email,
        service: orderServiceName,
        brief: data.brief,
        createdAt: row.created_at,
      });
      if (!notification.ok) {
        console.error("Authenticated order owner notification failed", notification.detail);
      }
    } catch (notificationError) {
      console.error("Authenticated order owner notification failed", notificationError);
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
    if (data.packageSlug) {
      const { data: selectedPackage, error: packageError } = await admin
        .from("packages")
        .select("id,name")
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
    }

    const ipHash = await sha256(`${ip || "unknown"}:${process.env["RATE_LIMIT_SALT"] || "hm"}`);
    const since = new Date(Date.now() - 10 * 60_000).toISOString();
    const { count, error: countError } = await admin
      .from("orders")
      .select("id", { count: "exact", head: true })
      .contains("brief_detail", { ip_hash: ipHash })
      .gte("created_at", since);
    if (countError) {
      console.error("Guest order rate limit check failed", countError);
      return {
        ok: false,
        reason: "error",
        message: "The order limit couldn't be checked. Please try again shortly.",
      };
    }
    if ((count ?? 0) >= 3) {
      return {
        ok: false,
        reason: "rate_limited",
        message: "You've submitted a few orders recently. Please wait a few minutes.",
      };
    }

    const { data: row, error } = await admin
      .from("orders")
      .insert({
        idempotency_key: data.idempotencyKey,
        contact_email: data.email,
        contact_name: data.name,
        email: data.email,
        service_id: data.serviceId ?? null,
        package_id: packageId,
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
        status: "requested",
        email_verified: false,
      })
      .select("id,display_id,created_at")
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

    try {
      const { notifyOrderOwner } = await import("./notify.server");
      const notification = await notifyOrderOwner({
        id: row.id,
        orderNumber: row.display_id,
        name: data.name,
        email: data.email,
        service: orderServiceName,
        brief: data.brief,
        createdAt: row.created_at,
      });
      if (!notification.ok)
        console.error("Guest order owner notification failed", notification.detail);
    } catch (notificationError) {
      console.error("Guest order owner notification failed", notificationError);
    }

    const resendKey = process.env["RESEND_API_KEY"];
    if (resendKey) {
      try {
        const origin = new URL(process.env["SITE_URL"] || "https://haidermohsin.com").origin;
        const link = await admin.auth.admin.generateLink({
          type: "magiclink",
          email: data.email,
          options: { redirectTo: `${origin}/app` },
        });
        const claimUrl = link.data?.properties?.action_link;
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: process.env["NOTIFY_EMAIL_FROM"] || "Haider Mohsin <orders@haidermohsin.com>",
            to: [data.email],
            subject: "Review your haidermohsin.com order",
            html: `<p>Hi ${escapeHtml(data.name)},</p><p>Your request for <b>${escapeHtml(orderServiceName)}</b> is saved for review.</p><p><a href="${escapeHtml(`${origin}/order/${row.id}`)}">Review your request</a></p>${claimUrl ? `<p><a href="${escapeHtml(claimUrl)}">Verify your email and claim this order</a></p>` : ""}`,
          }),
        });
        if (!response.ok) {
          console.error(
            "Guest order confirmation email failed",
            response.status,
            await response.text(),
          );
        }
      } catch (emailError) {
        console.error("Guest order confirmation email failed", emailError);
      }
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
  .inputValidator((input: unknown) =>
    z.object({ id: z.uuid(), accessToken: z.string().min(1) }).parse(input),
  )
  .handler(async ({ data }) => {
    const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
    const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !serviceKey) return null;
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await admin.auth.getUser(data.accessToken);
    if (authError || !authData.user?.email_confirmed_at) return null;
    const { data: row } = await admin
      .from("orders")
      .select("id,contact_name,service_name,brief_summary,status,quoted_amount_usd")
      .eq("id", data.id)
      .eq("user_id", authData.user.id)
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
