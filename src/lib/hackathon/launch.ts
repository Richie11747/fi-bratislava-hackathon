import { FI_APPROVED } from "@/lib/brand";
import type { Hackathon } from "@/lib/db/schema";
import { isDemoMode } from "@/lib/env";
import { missingHackathonFacts, missingLegalFacts } from "@/lib/legal";
import { isRegistrationOpen } from "./rules";

/**
 * People may not sign up to terms that are still a draft: Founder Institute has to approve the event, and the
 * operator, the organizer and the prize have to be filled in. The demo has made-up people, so it is not held.
 */
export function registrationOnHold(h: Parameters<typeof missingHackathonFacts>[0], approved = FI_APPROVED): boolean {
  if (isDemoMode()) return false;
  return !approved || missingLegalFacts().length > 0 || missingHackathonFacts(h).length > 0;
}

/** Open by its dates and phase, and nothing legal is missing. */
export function canRegisterNow(h: Hackathon): boolean {
  return isRegistrationOpen(h) && !registrationOnHold(h);
}
