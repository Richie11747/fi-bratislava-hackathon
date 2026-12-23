import { CONTACT_EMAIL } from "@/lib/contact";
import type { Hackathon } from "@/lib/db/schema";

/**
 * Facts the legal pages need. LEGAL is about the platform and its operator: fill it in here. Who organizes one
 * hackathon and what the winner gets belongs to that hackathon (Admin → Nastavenie). A `null` shows up on the page
 * as a highlighted "[doplniť: …]" and keeps the draft notice on. What to settle before launch: docs/LEGAL.md.
 */
export const LEGAL = {
  /** Bump when the terms or the code of conduct change; stored with every registration. */
  version: "2026-12-23",
  effectiveFrom: null as string | null,
  /** Who runs the website (Sparke). It only provides the site, Founder Institute organizes the hackathon. */
  operator: {
    name: null as string | null,
    seat: null as string | null,
    ico: null as string | null,
    register: null as string | null,
  },
  email: CONTACT_EMAIL,
  /** Where people talk and pitch, e.g. "Discord" and "Google Meet". */
  chatTool: "Discord",
  callTool: null as string | null,
  hosting: null as string | null,
  /** Data processing agreements (GDPR art. 28) with the services listed in the privacy policy: true once they exist. */
  processorContracts: false as boolean,
  /** Who to write to on Discord when somebody breaks the code of conduct. */
  conductContact: null as string | null,
  eligibility: null as string | null,
  /** The announcement of a public contest has to say by when it is judged (§ 847 Občiansky zákonník), e.g. "do 7 dní od uzávierky". */
  juryDecides: null as string | null,
  prize: { notifyDays: 7, replyDays: 14 },
  mediaYears: 3,
  retention: { registrationMonths: 3, prizeYears: 5, incidentYears: 1, applicationYears: 1 },
  /** The partner consent is offered only when somebody is listed: a consent must name who gets the data. */
  partners: [] as string[],
};

const FACTS: [string, () => string | null][] = [
  ["názov prevádzkovateľa", () => LEGAL.operator.name],
  ["sídlo prevádzkovateľa", () => LEGAL.operator.seat],
  ["IČO prevádzkovateľa", () => LEGAL.operator.ico],
  ["zápis v registri", () => LEGAL.operator.register],
  ["kontaktný e-mail", () => LEGAL.email],
  ["nástroj na prezentácie", () => LEGAL.callTool],
  ["hosting webu", () => LEGAL.hosting],
  ["zmluvy so spracovateľmi údajov", () => (LEGAL.processorContracts ? "áno" : null)],
  ["kontakt na nahlásenie", () => LEGAL.conductContact],
  ["odkiaľ sa dá súťažiť", () => LEGAL.eligibility],
  ["dokedy porota rozhodne", () => LEGAL.juryDecides],
  ["dátum platnosti podmienok", () => LEGAL.effectiveFrom],
];

/** What the platform itself is missing, in the operator's words. Empty = complete. */
export function missingLegalFacts(): string[] {
  return FACTS.filter(([, get]) => !get()).map(([label]) => label);
}

export type OrganizerFacts = {
  name: string | null;
  seat: string | null;
  ico: string | null;
  register: string | null;
  email: string | null;
};

type HackathonFacts = Pick<
  Hackathon,
  | "organizerName"
  | "organizerSeat"
  | "organizerIco"
  | "organizerRegister"
  | "organizerEmail"
  | "mainPrize"
  | "prizeTerms"
>;

/**
 * The legal organizer of one hackathon. It never falls back to the platform: Sparke only runs the website, so
 * somebody has to be named, for main events too.
 */
export function organizerOf(h: HackathonFacts): OrganizerFacts {
  return {
    name: h.organizerName,
    seat: h.organizerSeat,
    ico: h.organizerIco,
    register: h.organizerRegister,
    email: h.organizerEmail,
  };
}

/** What one hackathon needs before it goes public. IČO and register are optional: a person can organize too. */
export function missingHackathonFacts(h: HackathonFacts): string[] {
  const o = organizerOf(h);
  const out: string[] = [];
  if (!o.name) out.push("názov organizátora");
  if (!o.seat) out.push("sídlo organizátora");
  if (!o.email) out.push("kontaktný e-mail organizátora");
  if (h.mainPrize && !h.prizeTerms) out.push("podmienky ceny");
  return out;
}
