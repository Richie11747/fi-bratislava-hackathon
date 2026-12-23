import "server-only";

/** True when Cloudflare Turnstile is configured (both keys). Without it the sign-in form has no challenge. */
function isTurnstileEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

/**
 * Checks a Turnstile token with Cloudflare (server-side, the secret never leaves the server).
 * Not configured: always passes. Configured but Cloudflare unreachable: fails, so the check cannot be skipped.
 */
export async function verifyTurnstile(token: string | null | undefined, ip: string | null): Promise<boolean> {
  if (!isTurnstileEnabled()) return true;
  if (!token) return false;
  const body = new FormData();
  body.set("secret", process.env.TURNSTILE_SECRET_KEY!);
  body.set("response", token);
  if (ip) body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5_000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (err) {
    console.error("[turnstile] overenie zlyhalo", err instanceof Error ? err.message : err);
    return false;
  }
}
