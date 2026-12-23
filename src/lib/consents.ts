import { LEGAL } from "@/lib/legal";

/**
 * Voluntary consents given with a registration. Each one is separate, never pre-ticked, stored as the time
 * it was given (null = no consent) and can be withdrawn in the profile. Pure, shared by forms and actions.
 */
export const CONSENTS = {
  newsletter: {
    column: "newsletterConsentAt",
    short: "Novinky",
    text: "Chcem dostávať e-mailom novinky o ďalších hackathonoch na tomto webe.",
  },
  media: {
    column: "mediaConsentAt",
    short: "Záznamy",
    text: `Súhlasím, aby organizátor zverejnil záznamy a snímky obrazovky, na ktorých som, a moje pitch video na webe a sociálnych sieťach hackathonu na účel propagácie, najviac na ${LEGAL.mediaYears} roky.`,
  },
  partners: {
    column: "partnersConsentAt",
    short: "Partneri",
    text: `Súhlasím, aby organizátor poskytol moje meno, e-mail a profil (LinkedIn, GitHub) partnerom hackathonu (${LEGAL.partners.join(", ")}) na účel pracovných ponúk.`,
  },
} as const;

type ConsentKey = keyof typeof CONSENTS;
type ConsentColumn = (typeof CONSENTS)[ConsentKey]["column"];
export type ConsentTimes = Record<ConsentColumn, Date | null>;

/** The partner consent needs somebody to name, so it is offered only when partners are listed. */
export function offeredConsents(partners: readonly string[] = LEGAL.partners): ConsentKey[] {
  return (Object.keys(CONSENTS) as ConsentKey[]).filter((k) => k !== "partners" || partners.length > 0);
}

/** New stored values: a consent that stays keeps its original time, a withdrawn or not offered one is null. */
export function consentTimes(
  given: Record<ConsentKey, boolean>,
  before: ConsentTimes | null,
  now: Date,
  offered: readonly ConsentKey[] = offeredConsents(),
): ConsentTimes {
  const at = (key: ConsentKey) =>
    offered.includes(key) && given[key] ? (before?.[CONSENTS[key].column] ?? now) : null;
  return { newsletterConsentAt: at("newsletter"), mediaConsentAt: at("media"), partnersConsentAt: at("partners") };
}
