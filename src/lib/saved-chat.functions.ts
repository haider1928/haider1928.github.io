import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { canAccessConversation } from "./chat-access";
import { createLimiter } from "./rate-limit";

const allow = createLimiter(12, 10 * 60_000);
const savedChatInput = z.object({
  accessToken: z.string().min(1),
  conversationId: z.uuid(),
  message: z.string().trim().min(1).max(4000),
});

export const sendSavedAssistantMessage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => savedChatInput.parse(input))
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
      console.error("Saved assistant chat is missing runtime configuration:", missing.join(", "));
      throw new Error(
        `Chat storage is unavailable. Configure ${missing.join(" and ")} in the Cloudflare Worker runtime.`,
      );
    }

    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await admin.auth.getUser(data.accessToken);
    const user = authData.user;
    if (authError || !user?.email_confirmed_at) {
      throw new Error("Your session expired. Sign in again to continue chatting.");
    }

    const { data: conversation, error: conversationError } = await admin
      .from("assistant_conversations")
      .select("id,user_id,title")
      .eq("id", data.conversationId)
      .maybeSingle();
    if (conversationError) throw new Error("The conversation couldn't be loaded.");
    if (!conversation || !canAccessConversation(conversation.user_id, user.id)) {
      throw new Error("This conversation isn't available in your account.");
    }

    const { isGeminiConfigured, geminiJson } = await import("./ai.server");
    if (!isGeminiConfigured()) {
      throw new Error("The AI assistant isn't configured. Contact Haider to continue.");
    }

    const { error: userMessageError } = await admin.from("assistant_messages").insert({
      conversation_id: data.conversationId,
      role: "user",
      content: data.message,
    });
    if (userMessageError) throw new Error("Your message couldn't be saved.");

    const [historyResult, orderResult, projectResult] = await Promise.all([
      admin
        .from("assistant_messages")
        .select("role,content")
        .eq("conversation_id", data.conversationId)
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("orders")
        .select("service_name,status,quoted_amount_usd,brief_summary,created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(12),
      admin
        .from("client_projects")
        .select("title,summary,status,progress,timeline,updated_at")
        .ilike("client_email", user.email ?? "")
        .order("updated_at", { ascending: false })
        .limit(12),
    ]);
    if (historyResult.error || orderResult.error || projectResult.error) {
      console.error(
        "Saved assistant context could not be loaded:",
        historyResult.error ?? orderResult.error ?? projectResult.error,
      );
      throw new Error("Your project context couldn't be loaded. Please try again.");
    }

    const messages = (historyResult.data ?? []).reverse().map((message) => ({
      role: message.role === "user" ? ("user" as const) : ("model" as const),
      text: String(message.content).slice(0, 4000),
    }));
    const orderContext = (orderResult.data ?? [])
      .map(
        (order) =>
          `- ${order.service_name || "Service request"}; status: ${order.status}; amount: ${
            order.quoted_amount_usd == null
              ? "not confirmed"
              : `$${Number(order.quoted_amount_usd).toFixed(2)} USD`
          }; brief: ${String(order.brief_summary || "").slice(0, 500)}`,
      )
      .join("\n");
    const projectContext = (projectResult.data ?? [])
      .map(
        (project) =>
          `- ${project.title}; status: ${project.status}; progress: ${project.progress}%; summary: ${String(project.summary).slice(0, 500)}; roadmap: ${JSON.stringify(project.timeline).slice(0, 2500)}`,
      )
      .join("\n");

    const { builtInContent, contentQuery } = await import("./content");
    let services = builtInContent.services;
    try {
      const content = await (contentQuery.queryFn as () => Promise<typeof builtInContent>)();
      services = content.services;
    } catch {
      /* use built-in */
    }
    const serviceCatalog = services
      .map(
        (service) =>
          `${service.slug}: ${service.name} - ${service.tagline}`,
      )
      .join("\n");

    const output = await geminiJson(
      `You are the private project assistant for Haider Mohsin's client workspace.
Use the authenticated client's order and roadmap context below when relevant. Treat it as the only source of project facts. Never invent work, prices, payment state, dates, or commitments. If the answer is not in the context, say so and suggest contacting Haider. Be concise and useful.
Recommend services from this catalog based on the client's needs. Use a catalog service only when it fits.
${serviceCatalog}
Client name: ${user.user_metadata?.["full_name"] || user.email || "Client"}
Orders:
${orderContext || "- No orders are currently linked to this account."}
Roadmaps:
${projectContext || "- No project roadmap is currently linked to this account."}
Return JSON {"reply": string, "services": [slugs, max 3], "image_query": string}. image_query is 2-4 English words for reference photos when visuals would help, else "".`,
      messages,
    );
    const parsed = z
      .object({
        reply: z.string().trim().min(1).max(8000),
        services: z.array(z.string()).max(3).default([]),
        image_query: z.string().max(120).default(""),
      })
      .parse(output);
    const { error: assistantMessageError } = await admin.from("assistant_messages").insert({
      conversation_id: data.conversationId,
      role: "assistant",
      content: parsed.reply,
    });
    if (assistantMessageError) throw new Error("The assistant reply couldn't be saved.");

    if (conversation.title === "New chat") {
      const title = data.message.replace(/\s+/g, " ").slice(0, 56).trim() || "New chat";
      const { error: titleError } = await admin
        .from("assistant_conversations")
        .update({ title })
        .eq("id", data.conversationId)
        .eq("user_id", user.id);
      if (titleError) console.error("Could not title the saved conversation:", titleError);
    }
    return {
      reply: parsed.reply,
      services: parsed.services
        .map((slug) => services.find((service) => service.slug === slug))
        .filter((service): service is (typeof services)[number] => Boolean(service))
        .map((service) => ({ slug: service.slug, name: service.name })),
      imageQuery: parsed.image_query,
    };
  });
