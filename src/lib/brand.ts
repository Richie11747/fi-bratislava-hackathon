/** The site's name and one-line description. Change them here; pages, e-mails and certificates follow. */
export const BRAND = {
  name: "FI Bratislava Hackathon",
  short: "FI Bratislava",
  host: "Founder Institute Bratislava",
  tagline: "Vyhraj hackathon. Vstúp do Founder Institute.",
  description:
    "Víkendový online hackathon. Nájdi tím, postav prototyp a ukáž ho porote. Účasť je zadarmo, od 18 rokov.",
} as const;

/** Who runs the website. Named only in the footer and the legal pages. */
export const OPERATOR = "Sparke";

/**
 * Has Founder Institute confirmed its name and the main prize in writing? While false, the whole site is a preview:
 * a notice on every page, the prize marked as unconfirmed, hidden from search engines, and a real (non-demo) server
 * refuses to publish a draft. The FI logo is not used either way until they send it.
 */
export const FI_APPROVED: boolean = false;
