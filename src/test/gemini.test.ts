import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { geminiJson } from "@/lib/ai.server";

const ok = () =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }] }));
const realFetch = globalThis.fetch;
const realRandom = Math.random;
const realWarn = console.warn;
let used: string[] = [];
let logged = "";

function fake(reply: (key: string) => Response) {
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    const key = (init!.headers as Record<string, string>)["x-goog-api-key"]!;
    used.push(key);
    return reply(key);
  }) as typeof fetch;
}
const ask = () => geminiJson("s", [{ role: "user", text: "hi" }]);

beforeEach(() => {
  used = [];
  logged = "";
  process.env["GEMINI_API_KEYS"] = "secret-one, secret-two";
  Math.random = () => 0;
  console.warn = (...a: unknown[]) => void (logged += a.join(" "));
});
afterEach(() => {
  globalThis.fetch = realFetch;
  Math.random = realRandom;
  console.warn = realWarn;
  delete process.env["GEMINI_API_KEYS"];
});

describe("Gemini key fallback", () => {
  it("moves to the next key when one hits its limit", async () => {
    fake((k) => (k === "secret-one" ? new Response("", { status: 429 }) : ok()));
    expect(await ask()).toEqual({ a: 1 });
    expect(used).toEqual(["secret-one", "secret-two"]);
  });

  it("moves on when a request throws, without logging the key", async () => {
    fake((k) => {
      if (k === "secret-one") throw new Error(`bad key ${k}`);
      return ok();
    });
    expect(await ask()).toEqual({ a: 1 });
    expect(logged).not.toContain("secret-one");
  });

  it("gives a clear error with no key in it when every key fails", async () => {
    fake(() => new Response("", { status: 500 }));
    const error = await ask().catch((e: Error) => e);
    expect((error as Error).message).toContain("every key failed");
    expect((error as Error).message + logged).not.toContain("secret-");
  });
});
