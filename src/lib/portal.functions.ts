import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { STAGE_ICONS, type Timeline } from "./portal";

export const createClientAccount = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z.object({ token: z.string(), email: z.email(), password: z.string().min(8).max(72) }).parse(i),
  )
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin.server");
    const admin = await requireAdmin(data.token);
    const { error } = await admin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    });
    if (error) throw new Error(error.message);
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

// Soft per-isolate limit to protect the free Gemini quota.
const hits = new Map<string, number[]>();

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        messages: z
          .array(z.object({ role: z.enum(["user", "model"]), text: z.string().max(800) }))
          .min(1)
          .max(10),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    const ip = getRequest().headers.get("cf-connecting-ip") ?? "unknown";
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
    if (recent.length >= 12) throw new Error("That's a lot of questions. Try again in a few minutes.");
    hits.set(ip, [...recent, now]);

    const { builtInContent, contentQuery } = await import("./content");
    let services = builtInContent.services;
    try {
      const content = await (contentQuery.queryFn as () => Promise<typeof builtInContent>)();
      services = content.services;
    } catch {
      /* use built-in */
    }
    const { geminiJson } = await import("./ai.server");
    const out = await geminiJson(
      `You are the assistant on Haider Mohsin's website (web development, security, AI, Python lessons; Lahore).
Help the visitor pick services from this list only:
${services.map((s) => `${s.slug}: ${s.name} - ${s.tagline}`).join("\n")}
Never invent prices, deadlines or past clients. Prices are custom quotes. Stay on topic. Be brief and use the visitor's language.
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
      services: services
        .filter((s) => parsed.services.includes(s.slug))
        .slice(0, 3)
        .map((s) => ({ slug: s.slug, name: s.name })),
    };
  });
