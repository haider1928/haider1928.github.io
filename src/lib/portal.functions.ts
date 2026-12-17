import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { STAGE_ICONS, type Timeline } from "./portal";
import { fromPrice } from "./price";
import { createLimiter } from "./rate-limit";

export const createClientAccount = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ token: z.string(), email: z.email() }).parse(i))
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin.server");
    const admin = await requireAdmin(data.token);
    const { error } = await admin.auth.admin.inviteUserByEmail(data.email);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const orderRequestInput = z
  .object({
    accessToken: z.string().min(1),
    orderId: z.uuid(),
    requestType: z.enum(["change_package", "cancel"]),
    requestedPackageSlug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(80)
      .optional(),
    message: z.string().trim().max(1000).default(""),
  })
  .superRefine((request, context) => {
    if (request.requestType === "change_package" && !request.requestedPackageSlug) {
      context.addIssue({
        code: "custom",
        message: "Choose an available package.",
        path: ["requestedPackageSlug"],
      });
    }
    if (request.requestType === "cancel" && request.requestedPackageSlug) {
      context.addIssue({
        code: "custom",
        message: "A cancellation request cannot include a package.",
        path: ["requestedPackageSlug"],
      });
    }
  });

export const submitClientOrderRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => orderRequestInput.parse(input))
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

    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("id,user_id,package_id,status")
      .eq("id", data.orderId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (orderError) throw new Error("The order couldn't be verified.");
    if (!order) throw new Error("This order isn't available in your account.");
    if (["cancelled", "delivered"].includes(order.status)) {
      throw new Error("This order is closed and can no longer be changed.");
    }

    if (data.requestType === "change_package") {
      const { data: selectedPackage, error: packageError } = await admin
        .from("packages")
        .select("id")
        .eq("slug", data.requestedPackageSlug!)
        .eq("active", true)
        .maybeSingle();
      if (packageError) throw new Error("The package couldn't be checked.");
      if (!selectedPackage) throw new Error("That package is no longer available.");
      if (selectedPackage.id === order.package_id) {
        throw new Error("This order already uses that package.");
      }
    }

    const { data: pending, error: pendingError } = await admin
      .from("client_order_requests")
      .select("id")
      .eq("order_id", order.id)
      .eq("user_id", user.id)
      .eq("status", "pending")
      .maybeSingle();
    if (pendingError) throw new Error("The existing request couldn't be checked.");
    if (pending) throw new Error("This order already has a request waiting for review.");

    const { error: insertError } = await admin.from("client_order_requests").insert({
      order_id: order.id,
      user_id: user.id,
      request_type: data.requestType,
      requested_package_slug: data.requestedPackageSlug ?? null,
      message: data.message,
    });
    if (insertError?.code === "23505") {
      throw new Error("This order already has a request waiting for review.");
    }
    if (insertError) throw new Error("The request couldn't be saved. Please try again.");
    return { ok: true };
  });

const timelineSchema = z.object({
  stages: z
    .array(
      z.object({
        title: z.string().max(80),
        icon: z.string(),
        note: z.string().max(300).default(""),
        tasks: z.array(z.object({ title: z.string().max(140), done: z.boolean() })).max(20),
      }),
    )
    .min(1)
    .max(12),
});

export const draftTimeline = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        token: z.string(),
        title: z.string().max(120),
        summary: z.string().max(2000),
        update: z.string().min(1).max(4000),
        current: timelineSchema.or(z.object({ stages: z.array(z.never()) })),
      })
      .parse(i),
  )
  .handler(async ({ data }): Promise<Timeline> => {
    const { requireAdmin } = await import("./admin.server");
    await requireAdmin(data.token);
    const { geminiJson } = await import("./ai.server");
    const out = await geminiJson(
      `You maintain a client-facing project roadmap. Return JSON {"stages":[{"title","icon","note","tasks":[{"title","done"}]}]}.
icon is one of: ${STAGE_ICONS.join(", ")}. 4 to 8 stages in order, 2 to 8 short tasks each, plain English.
If a roadmap exists, keep its stages and tasks and only change what the update says. Mark done only what the update says is finished. note is one short sentence or "".`,
      [
        {
          role: "user",
          text: `Project: ${data.title}\n${data.summary}\nCurrent roadmap: ${JSON.stringify(data.current)}\nUpdate from the developer: ${data.update}`,
        },
      ],
    );
    return timelineSchema.parse(out);
  });

const allow = createLimiter(12, 10 * 60_000);

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        guestSessionId: z.string().uuid(),
        accessToken: z.string().min(1).optional(),
        messages: z
          .array(z.object({ role: z.enum(["user", "model"]), text: z.string().max(800) }))
          .min(1)
          .max(10),
        serviceSlug: z.string().max(80).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    const ip = getRequest().headers.get("cf-connecting-ip") ?? "unknown";
    if (!allow(ip)) throw new Error("That's a lot of questions. Try again in a few minutes.");

    const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
    const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !serviceKey) {
      const missing = [
        !url ? "SUPABASE_URL (or VITE_SUPABASE_URL)" : "",
        !serviceKey ? "SUPABASE_SERVICE_ROLE_KEY" : "",
      ].filter(Boolean);
      console.error("AI chat storage is missing runtime configuration:", missing.join(", "));
      return {
        reply:
          "The AI assistant is temporarily unavailable because chat storage is not configured.",
        imageQuery: "",
        services: [],
        limitReached: false,
        unconfigured: true,
      };
    }
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (data.accessToken) {
      const { data: authData, error } = await admin.auth.getUser(data.accessToken);
      if (error || !authData.user?.email_confirmed_at) {
        throw new Error("Your session expired. Sign in again to continue chatting.");
      }
    } else {
      const sessionHashBytes = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(
          `${data.guestSessionId}:${process.env["RATE_LIMIT_SALT"] || "hm"}`,
        ),
      );
      const sessionHash = Array.from(new Uint8Array(sessionHashBytes), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      const { data: usage, error: usageError } = await admin.rpc("consume_guest_chat_message", {
        p_session_hash: sessionHash,
      });
      if (usageError) {
        console.error("Could not check the guest AI message allowance:", usageError);
        throw new Error("The assistant could not check your free message allowance.");
      }
      const allowance = Array.isArray(usage) ? usage[0] : usage;
      if (!allowance?.allowed) {
        return {
          reply:
            "You've used your 5 free guest messages. Sign in or create an account to continue.",
          imageQuery: "",
          services: [],
          limitReached: true,
          unconfigured: false,
        };
      }
    }

    const { builtInContent, contentQuery } = await import("./content");
    let services = builtInContent.services;
    try {
      const content = await (contentQuery.queryFn as () => Promise<typeof builtInContent>)();
      services = content.services;
    } catch {
      /* use built-in */
    }
    const focusedService = services.find((service) => service.slug === data.serviceSlug);
    const { geminiJson, isGeminiConfigured } = await import("./ai.server");
    if (!isGeminiConfigured()) {
      return {
        reply: "The AI assistant is not configured yet. Please contact Haider by phone or email.",
        imageQuery: "",
        services: [],
        limitReached: false,
        unconfigured: true,
      };
    }
    const out = await geminiJson(
      `You are the assistant on Haider Mohsin's website (web development, security, AI, Python lessons; Lahore).
${focusedService ? `The visitor opened the assistant from this service: ${focusedService.name} (${focusedService.slug}). Prioritize answering about it, using only the catalog facts below.` : ""}
Help the visitor pick services from this list only:
${services.map((s) => `${s.slug}: ${s.name} - ${s.tagline} (${fromPrice(s)})`).join("\n")}
Quote only the prices listed above. Never invent deadlines or past clients. Stay on topic. Be brief and use the visitor's language.
Return JSON {"reply": string, "services": [slugs, max 3], "image_query": string}. image_query is 2-4 English words for reference photos when visuals would help (for example "coffee shop interior"), else "".`,
      data.messages,
    );
    const parsed = z
      .object({
        reply: z.string(),
        services: z.array(z.string()).default([]),
        image_query: z.string().default(""),
      })
      .parse(out);
    return {
      reply: parsed.reply,
      imageQuery: parsed.image_query.slice(0, 60),
      limitReached: false,
      unconfigured: false,
      services: services
        .filter((s) => parsed.services.includes(s.slug))
        .slice(0, 3)
        .map((s) => ({ slug: s.slug, name: s.name })),
    };
  });
