import { LEGAL } from "@/lib/legal";

/**
 * How long personal data of a finished hackathon is kept (privacy policy, /ochrana-udajov):
 * - after `registrationMonths`: registrations (and with them certificates), teams and projects that won nothing;
 * - after `prizeYears`: the winners' teams and projects too (kept as the record of the prize).
 * Decided applications to host are kept for `applicationYears` after the decision.
 * Pure rules, unit-tested; lib/retention.ts applies them.
 */
export type RetentionStage = "keep" | "registrations" | "all";

type RetentionInput = { status: string; endsAt: Date | null };

function addMonths(date: Date, months: number) {
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

const addDays = (date: Date, days: number) => new Date(date.getTime() + days * 24 * 60 * 60_000);

/** When registrations and non-winning teams go, or null while the hackathon is not over. */
export function registrationsExpireAt(h: RetentionInput): Date | null {
  if (h.status !== "finished" || !h.endsAt) return null;
  return addMonths(h.endsAt, LEGAL.retention.registrationMonths);
}

export function retentionStage(h: RetentionInput, now: Date): RetentionStage {
  if (h.status !== "finished" || !h.endsAt) return "keep";
  if (now >= addMonths(h.endsAt, LEGAL.retention.prizeYears * 12)) return "all";
  if (now >= addMonths(h.endsAt, LEGAL.retention.registrationMonths)) return "registrations";
  return "keep";
}

/** Over, but never switched to "finished": its data would be kept for good. Shown to the organizer in the admin. */
export function needsFinishing(h: RetentionInput, now = new Date()): boolean {
  return h.status !== "draft" && h.status !== "finished" && !!h.endsAt && now > addDays(h.endsAt, 14);
}

/** Organizer interventions and incident notes are kept this long. */
export function auditLogCutoff(now: Date): Date {
  return addMonths(now, -12 * LEGAL.retention.incidentYears);
}

export function applicationCutoff(now: Date): Date {
  return addMonths(now, -12 * LEGAL.retention.applicationYears);
}
