import "server-only";
import { CONTACT_EMAIL } from "@/lib/contact";

export type Mail = { to: string; subject: string; html: string };

const API = "https://api.resend.com/emails";
/** Resend takes at most this many e-mails in one batch request. */
const BATCH = 100;
const TRIES = 3;

/** The address in .env.example still has a placeholder domain: that counts as not set up. */
export function isEmailConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.RESEND_API_KEY && env.EMAIL_FROM && !env.EMAIL_FROM.includes("YOUR-DOMAIN"));
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** One request to Resend. Too many at once (429) is retried, any other failure is logged and reported as false. */
async function post(url: string, body: unknown, label: string, pause: number): Promise<boolean> {
  try {
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return true;
      if (res.status !== 429 || attempt === TRIES) {
        console.error(`[email failed] ${res.status} ${label}`);
        return false;
      }
      await wait(pause * attempt);
    }
  } catch (err) {
    console.error(`[email failed] ${label}`, err);
    return false;
  }
}

const payload = (m: Mail) => ({
  from: process.env.EMAIL_FROM,
  to: m.to,
  subject: m.subject,
  html: m.html,
  ...(CONTACT_EMAIL ? { reply_to: CONTACT_EMAIL } : {}),
});

/**
 * Transactional e-mail via the Resend HTTP API. Without RESEND_API_KEY/EMAIL_FROM it logs and skips,
 * so local development works without an e-mail provider. Sending never throws: a failed e-mail
 * must not break the action that triggered it. Returns whether Resend accepted it.
 */
export async function sendEmail(mail: Mail, pause = 1000): Promise<boolean> {
  if (!isEmailConfigured()) {
    console.info(`[email skipped: not configured] ${mail.subject}`);
    return false;
  }
  return post(API, payload(mail), mail.subject, pause);
}

/** Many e-mails (results, team notices) in a few requests, one after another: Resend limits requests per second. */
export async function sendEmailBatch(mails: Mail[], pause = 1000): Promise<void> {
  if (mails.length === 0) return;
  if (!isEmailConfigured()) {
    console.info(`[email skipped: not configured] ${mails.length}× ${mails[0]!.subject}`);
    return;
  }
  for (let i = 0; i < mails.length; i += BATCH) {
    const part = mails.slice(i, i + BATCH);
    await post(`${API}/batch`, part.map(payload), `${part.length}× ${part[0]!.subject}`, pause);
  }
}
