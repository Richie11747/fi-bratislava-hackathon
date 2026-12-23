import "server-only";
import { createDbRateLimiter } from "@/lib/auth/db-rate-limit";
import { ActionError } from "./result";

/** Limits for actions that send e-mails to other people or cost money. Per user, stored in the DB. */
const HOUR = 60 * 60_000;

const limits = {
  /** E-mail to any address the team leader types in: must not become a spam relay. */
  teamInvite: createDbRateLimiter("team-invite", { limit: 20, windowMs: HOUR }),
  /** Every request e-mails the team's leader. */
  joinRequest: createDbRateLimiter("join-request", { limit: 20, windowMs: HOUR }),
  /** Hosts only (organizers pay the bill): one run can cost a request per project. */
  aiSummaries: createDbRateLimiter("ai-summaries", { limit: 5, windowMs: HOUR }),
  /** Hosts only: adding a judge reveals whether an e-mail has an account. */
  judgeLookup: createDbRateLimiter("judge-lookup", { limit: 20, windowMs: HOUR }),
  deckUpload: createDbRateLimiter("deck-upload", { limit: 30, windowMs: HOUR }),
};

export async function enforceLimit(name: keyof typeof limits, userId: string) {
  const r = await limits[name](userId);
  if (!r.ok) throw new ActionError(`Priveľa pokusov. Skús to znova o ${Math.ceil(r.retryAfterSec / 60)} min.`);
}
