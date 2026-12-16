export type TurnstileResult =
  { ok: true } | { ok: false; reason: "not_configured" | "invalid_captcha" };

export async function verifyTurnstile(token: string, remoteIp?: string): Promise<TurnstileResult> {
  const secret = process.env["TURNSTILE_SECRET_KEY"];
  if (!secret) return { ok: false, reason: "not_configured" };
  if (!token) return { ok: false, reason: "invalid_captcha" };

  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      secret,
      response: token,
      ...(remoteIp ? { remoteip: remoteIp } : {}),
    }),
  });
  if (!response.ok) return { ok: false, reason: "invalid_captcha" };

  const result = (await response.json()) as { success?: unknown };
  return result.success === true ? { ok: true } : { ok: false, reason: "invalid_captcha" };
}
