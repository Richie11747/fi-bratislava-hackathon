import type { Hackathon, HackathonStatus } from "@/lib/db/schema";
import { counted } from "@/lib/format";

/**
 * Pure business rules for a hackathon's lifecycle. No DB access here, so they are easy to unit test
 * and identical on server and client.
 */
type Timeline = Pick<
  Hackathon,
  "status" | "registrationOpensAt" | "registrationClosesAt" | "startsAt" | "endsAt" | "submissionDeadline"
>;

export const STATUS_LABEL: Record<HackathonStatus, string> = {
  draft: "Pripravuje sa",
  registration: "Registrácia",
  live: "Prebieha",
  judging: "Hodnotí sa",
  finished: "Ukončený",
};

export function isRegistrationOpen(h: Timeline, now = new Date()): boolean {
  if (h.status !== "registration" && h.status !== "live") return false;
  if (h.registrationOpensAt && now < h.registrationOpensAt) return false;
  if (h.registrationClosesAt && now > h.registrationClosesAt) return false;
  return true;
}

/** Creating, joining and leaving teams is possible until the submission deadline. */
export function canManageTeams(h: Timeline, now = new Date()): boolean {
  if (h.status !== "registration" && h.status !== "live") return false;
  return !h.submissionDeadline || now <= h.submissionDeadline;
}

export function canEditSubmission(h: Timeline, locked: boolean, now = new Date()): boolean {
  if (locked || h.status !== "live") return false;
  return !h.submissionDeadline || now <= h.submissionDeadline;
}

export function teamHasRoom(memberCount: number, maxTeamSize: number): boolean {
  return memberCount < maxTeamSize;
}

export function meetsMinTeamSize(memberCount: number, minTeamSize: number): boolean {
  return memberCount >= minTeamSize;
}

/**
 * Why a team cannot submit yet, or null when it can. Checked on "submit" only; drafts are always allowed.
 * Order matters: the first message is the one the team sees.
 */
export function submissionBlocker(p: {
  memberCount: number;
  minTeamSize: number;
  hackathonHasCategories: boolean;
  teamHasCategory: boolean;
}): string | null {
  if (!meetsMinTeamSize(p.memberCount, p.minTeamSize))
    return `Tím musí mať aspoň ${counted(p.minTeamSize, "člena", "členov", "členov")}.`;
  if (p.hackathonHasCategories && !p.teamHasCategory) return "Najprv vyber kategóriu tímu na stránke Môj tím.";
  return null;
}

/** The next moment worth counting down to, or null when nothing is ahead. */
export function nextMilestone(h: Timeline, now = new Date()): { label: string; at: Date } | null {
  if (h.status === "judging" || h.status === "finished") return null; // closed early by the organizer
  const candidates: { label: string; at: Date | null }[] = [
    { label: "Registrácia sa otvára", at: h.registrationOpensAt },
    { label: "Štart hackathonu", at: h.startsAt },
    { label: "Deadline odovzdania", at: h.submissionDeadline },
    { label: "Koniec hackathonu", at: h.endsAt },
  ];
  const next = candidates
    .filter((c): c is { label: string; at: Date } => c.at !== null && c.at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  return next ?? null;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I

export function generateInviteCode(length = 8): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}
