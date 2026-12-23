import type { HackathonStatus } from "@/lib/db/schema";

/** What the organizer still has to do, for Admin → Prehľad. Pure, so it is tested without a database. */

export type SetupItem = { label: string; done: boolean; tab: string };

type Input = {
  startsAt: Date | null;
  submissionDeadline: Date | null;
  registrationClosesAt: Date | null;
  /** What the platform itself is missing (lib/legal.ts); null for a host, who can't do anything about it. */
  legalMissing: number | null;
  /** Organizer and prize of this hackathon (missingHackathonFacts). */
  factsMissing: number;
  categoryCount: number;
  criterionCount: number;
  judgeCount: number;
  agendaCount: number;
};

export function setupChecklist(h: Input): SetupItem[] {
  return [
    ...(h.legalMissing === null
      ? []
      : [{ label: "Právne údaje webu (src/lib/legal.ts)", done: h.legalMissing === 0, tab: "" }]),
    { label: "Organizátor a podmienky ceny", done: h.factsMissing === 0, tab: "/settings" },
    {
      label: "Termíny: uzávierka registrácie, štart a deadline odovzdania",
      done: Boolean(h.startsAt && h.submissionDeadline && h.registrationClosesAt),
      tab: "/settings",
    },
    { label: "Aspoň jedna kategória", done: h.categoryCount > 0, tab: "/settings" },
    { label: "Agenda", done: h.agendaCount > 0, tab: "/program" },
    { label: "Kritériá hodnotenia", done: h.criterionCount > 0, tab: "/judging" },
    { label: "Priradená porota", done: h.judgeCount > 0, tab: "/judging" },
  ];
}

/** The one thing to do next in the current phase. */
export const NEXT_STEP: Record<HackathonStatus, string> = {
  draft: "Hackathon je koncept a verejnosť ho nevidí. Keď je nastavenie hotové, otvor registráciu.",
  registration: "Registrácia beží. V deň štartu prepni stav na „Prebieha“, tímy potom môžu odovzdávať.",
  live: "Hackathon prebieha. Po deadline prepni na „Hodnotí sa“, odovzdania sa tým uzamknú.",
  judging: "Porota hodnotí. Keď je hotovo, zverejni výsledky v záložke Hodnotenie.",
  finished: "Hackathon skončil. Ďalší ročník pripravíš nižšie.",
};
