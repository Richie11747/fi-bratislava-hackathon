import type { Hackathon } from "@/lib/db/schema";

/**
 * The public timeline of the event, as shown on the event hub:
 * Registrácia → Stavanie → Odovzdanie → Hodnotenie → Výsledky.
 * Pure (no DB), so the hub and tests agree on what "now" is.
 */
type Timeline = Pick<
  Hackathon,
  "status" | "registrationOpensAt" | "registrationClosesAt" | "startsAt" | "endsAt" | "submissionDeadline"
>;

type PhaseState = "done" | "now" | "todo";
type PhaseKey = "registration" | "build" | "submission" | "judging" | "results";
export type EventPhase = { key: PhaseKey; label: string; state: PhaseState; at: Date | null };

/** The last hours before the deadline count as the "Odovzdanie" phase. */
const SUBMISSION_STRETCH_MS = 6 * 3600_000;

export function eventPhases(h: Timeline, now = new Date()): EventPhase[] {
  const judging = h.status === "judging";
  const finished = h.status === "finished";
  const closed = judging || finished;
  const live = h.status === "live";
  const deadline = h.submissionDeadline ?? h.endsAt;
  const deadlinePassed = deadline !== null && now >= deadline;
  const inStretch =
    live && deadline !== null && !deadlinePassed && deadline.getTime() - now.getTime() <= SUBMISSION_STRETCH_MS;

  const state = (done: boolean, current: boolean): PhaseState => (done ? "done" : current ? "now" : "todo");
  return [
    {
      key: "registration",
      label: "Registrácia",
      at: h.registrationOpensAt,
      state: state(live || closed, h.status === "registration"),
    },
    { key: "build", label: "Stavanie", at: h.startsAt, state: state(closed || deadlinePassed || inStretch, live) },
    // after the deadline, until the organizer starts judging, submissions are being wrapped up
    {
      key: "submission",
      label: "Odovzdanie",
      at: deadline,
      state: state(closed, inStretch || (live && deadlinePassed)),
    },
    { key: "judging", label: "Hodnotenie", at: null, state: state(finished, judging) },
    { key: "results", label: "Výsledky", at: null, state: state(false, finished) },
  ];
}

/** Project links go public once the deadline passed or judging started (no copying ideas mid-event). */
export function projectsArePublic(h: Timeline, now = new Date()): boolean {
  if (h.status === "judging" || h.status === "finished") return true;
  const deadline = h.submissionDeadline ?? h.endsAt;
  return deadline !== null && now >= deadline;
}

/** Scores are shown live as soon as judging starts. */
export function scoresArePublic(h: Pick<Hackathon, "status">): boolean {
  return h.status === "judging" || h.status === "finished";
}
