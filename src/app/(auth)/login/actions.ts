"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createDbRateLimiter } from "@/lib/auth/db-rate-limit";
import { finishSignIn } from "@/lib/auth/finish-sign-in";
import { safeNextPath } from "@/lib/auth/roles";
import { verifyTurnstile } from "@/lib/auth/turnstile";
import { emails, isEmailConfigured, sendEmail } from "@/lib/email";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { confirmLinkSchema, emailCodeSchema, magicLinkSchema, oauthProviderSchema } from "@/lib/validations/auth";

export type LoginState = {
  status: "idle" | "sent" | "error";
  message?: string;
  /** Set when the e-mail also carries a code that can be typed in (sent by us through Resend). */
  codeFor?: string;
};

// Each sign-in link is an e-mail: a few per address, a bit more per network (shared office / event Wi-Fi).
// Stored in the DB, so the limit holds across server instances (see lib/auth/db-rate-limit.ts).
const WINDOW = 10 * 60_000;
const perEmail = createDbRateLimiter("login-email", { limit: 3, windowMs: WINDOW });
const perIp = createDbRateLimiter("login-ip", { limit: 20, windowMs: WINDOW });
// A code is only a few digits, so guessing is stopped per address and per network.
const codePerEmail = createDbRateLimiter("login-code", { limit: 8, windowMs: WINDOW });
const codePerIp = createDbRateLimiter("login-code-ip", { limit: 40, windowMs: WINDOW });

const NOT_CONFIGURED: LoginState = { status: "error", message: "Supabase ešte nie je nakonfigurovaný (.env.local)." };

async function clientIp(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

async function tooMany(checks: [typeof perIp, string][]): Promise<string | null> {
  for (const [hit, key] of checks) {
    const limit = await hit(key);
    if (!limit.ok) return `Priveľa pokusov. Skús to znova o ${Math.ceil(limit.retryAfterSec / 60)} min.`;
  }
  return null;
}

function siteUrl(path: string, params: Record<string, string>) {
  const url = new URL(path, publicEnv().NEXT_PUBLIC_SITE_URL);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return url.toString();
}

/** Supabase makes the one-time token (and the account, if there is none yet), we send it in our own e-mail. */
async function sendOwnEmail(email: string, next: string): Promise<boolean> {
  const { data, error } = await createServiceClient().auth.admin.generateLink({ type: "magiclink", email });
  if (error) {
    console.error("[login] generateLink failed", error.message);
    return false;
  }
  const { email_otp, hashed_token } = data.properties;
  const url = siteUrl("/auth/confirm", { token_hash: hashed_token, next });
  return sendEmail({ to: email, ...emails.signIn({ code: email_otp, url }) });
}

export async function sendMagicLink(prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;

  const parsed = magicLinkSchema.safeParse({
    email: formData.get("email"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message };
  const { email } = parsed.data;
  const next = safeNextPath(parsed.data.next);
  // A failed second try must not hide the field for the code that already arrived.
  const codeFor = prev.codeFor === email ? email : undefined;

  const ip = await clientIp();
  const blocked = await tooMany([
    [perIp, ip ?? "unknown"],
    [perEmail, email],
  ]);
  if (blocked) return { status: "error", message: blocked, codeFor };
  if (!(await verifyTurnstile(formData.get("cf-turnstile-response")?.toString(), ip)))
    return { status: "error", message: "Overenie, že nie si robot, zlyhalo. Skús to znova.", codeFor };

  const failed: LoginState = {
    status: "error",
    message: "E-mail sa nepodarilo odoslať. Skús to znova o chvíľu.",
    codeFor,
  };
  if (isEmailConfigured()) {
    if (!(await sendOwnEmail(email, next))) return failed;
    return { status: "sent", codeFor: email, message: `Kód aj odkaz sme poslali na ${email}.` };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: siteUrl("/auth/callback", { next }) },
  });
  if (error) return failed;
  return { status: "sent", message: `Odkaz na prihlásenie sme poslali na ${email}.` };
}

/** The code from the e-mail, typed in on /login. Works on another device than the one with the mailbox. */
export async function verifyEmailCode(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const parsed = emailCodeSchema.safeParse({
    email: formData.get("email"),
    code: formData.get("code"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message };
  const { email, code, next } = parsed.data;

  const blocked = await tooMany([
    [codePerIp, (await clientIp()) ?? "unknown"],
    [codePerEmail, email],
  ]);
  if (blocked) return { status: "error", message: blocked };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ type: "email", email, token: code });
  if (error || !data.user) return { status: "error", message: "Kód nesedí alebo už neplatí. Pošli si nový." };
  redirect(await finishSignIn(supabase, data.user, safeNextPath(next)));
}

/** The button on /auth/confirm. The link itself signs nobody in: mail scanners open links and would use it up. */
export async function confirmEmailLink(formData: FormData) {
  const parsed = confirmLinkSchema.safeParse({
    token_hash: formData.get("token_hash"),
    next: formData.get("next") ?? undefined,
  });
  if (!isSupabaseConfigured() || !parsed.success) redirect("/login?error=link");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ type: "email", token_hash: parsed.data.token_hash });
  if (error || !data.user) redirect("/login?error=link");
  redirect(await finishSignIn(supabase, data.user, safeNextPath(parsed.data.next)));
}

export async function signInWithProvider(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/login?error=config");
  const provider = oauthProviderSchema.parse(formData.get("provider"));
  const next = safeNextPath(formData.get("next")?.toString());

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: siteUrl("/auth/callback", { next }) },
  });
  if (error || !data.url) redirect("/login?error=oauth");
  redirect(data.url);
}
