// Gemini with key and model fallback. Keys live only in Worker secrets:
// GEMINI_API_KEYS="key1,key2,..." and/or GEMINI_API_KEY_1 ... GEMINI_API_KEY_8.
const DEFAULT_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];

function keys() {
  const list = (process.env["GEMINI_API_KEYS"] ?? "").split(",");
  for (let i = 1; i <= 8; i++) list.push(process.env[`GEMINI_API_KEY_${i}`] ?? "");
  return [...new Set(list.map((k) => k.trim()).filter(Boolean))];
}

export function isGeminiConfigured() {
  return keys().length > 0;
}

type Msg = { role: "user" | "model"; text: string };

export async function geminiJson(system: string, messages: Msg[]): Promise<unknown> {
  const all = keys();
  if (!all.length) throw new Error("AI is not set up yet.");
  const models = process.env["GEMINI_MODEL"]
    ? [process.env["GEMINI_MODEL"], ...DEFAULT_MODELS]
    : DEFAULT_MODELS;
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
    generationConfig: { responseMimeType: "application/json" },
  });
  // Start at a random key so load is spread, then try every other key and model.
  const start = Math.floor(Math.random() * all.length);
  let attempts = 0;
  for (const model of models) {
    for (let i = 0; i < all.length && attempts < 12; i++) {
      attempts++;
      const k = (start + i) % all.length;
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": all[k]! },
            body,
            signal: AbortSignal.timeout(25_000),
          },
        );
        if (!res.ok) {
          console.warn(`Gemini key #${k + 1} ${model}: HTTP ${res.status}`);
          continue;
        }
        const json = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
        if (text) return JSON.parse(text);
      } catch (e) {
        const why = e instanceof Error ? e.message : String(e);
        console.warn(`Gemini key #${k + 1} ${model} failed`, why.replaceAll(all[k]!, "[key]"));
      }
    }
  }
  throw new Error(
    "The AI is unavailable: every key failed or hit its limit. Please try again later.",
  );
}
