import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyTurnstile } from "@/lib/turnstile.server";

const originalSecret = process.env["TURNSTILE_SECRET_KEY"];

beforeEach(() => {
  delete process.env["TURNSTILE_SECRET_KEY"];
});

afterEach(() => {
  if (originalSecret === undefined) delete process.env["TURNSTILE_SECRET_KEY"];
  else process.env["TURNSTILE_SECRET_KEY"] = originalSecret;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Turnstile verification", () => {
  it("fails closed when the server secret is missing", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    await expect(verifyTurnstile("token")).resolves.toEqual({
      ok: false,
      reason: "not_configured",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects a missing token without contacting Cloudflare", async () => {
    process.env["TURNSTILE_SECRET_KEY"] = "test-secret";
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    await expect(verifyTurnstile("")).resolves.toEqual({
      ok: false,
      reason: "invalid_captcha",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("only accepts a successful siteverify response", async () => {
    process.env["TURNSTILE_SECRET_KEY"] = "test-secret";
    const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = new URLSearchParams(String(init?.body));
      expect(body.get("secret")).toBe("test-secret");
      expect(body.get("response")).toBe("valid-token");
      expect(body.get("remoteip")).toBe("203.0.113.1");
      return Response.json({ success: true });
    });
    vi.stubGlobal("fetch", fetch);

    await expect(verifyTurnstile("valid-token", "203.0.113.1")).resolves.toEqual({
      ok: true,
    });
  });
});
