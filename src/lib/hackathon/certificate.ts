/**
 * Who gets a certificate and which one. Pure, so the rules are unit-tested and the same on the
 * dashboard (link shown?) and on the certificate page (what does it say?).
 *
 * A certificate exists once the hackathon is finished, for an approved registration whose team
 * submitted a project. The overall published rank decides the wording; a category win is mentioned too.
 */

type CertificateKind = "winner" | "podium" | "participant";

type CertificateFacts = {
  hackathonStatus: string;
  registrationStatus: string;
  submittedAt: Date | null;
  /** Overall published rank of the team's project, null if not ranked or not published. */
  rank: number | null;
  /** Category the project won (category rank 1, published), if any. */
  categoryWin: string | null;
};

type CertificateAward = {
  kind: CertificateKind;
  /** Headline of the certificate, e.g. "1. miesto" or "Účasť". */
  title: string;
  /** One line under the name. */
  line: string;
};

export function certificateAward(f: CertificateFacts): CertificateAward | null {
  if (f.hackathonStatus !== "finished") return null;
  if (f.registrationStatus !== "approved") return null;
  if (!f.submittedAt) return null;

  const category = f.categoryWin ? ` Víťaz kategórie ${f.categoryWin}.` : "";
  if (f.rank === 1) return { kind: "winner", title: "1. miesto", line: `Víťazný projekt hackathonu.${category}` };
  if (f.rank !== null && f.rank <= 3)
    return { kind: "podium", title: `${f.rank}. miesto`, line: `Umiestnenie na stupňoch víťazov.${category}` };
  return {
    kind: "participant",
    title: f.categoryWin ? "Víťaz kategórie" : "Účasť",
    line: f.categoryWin
      ? `Víťaz kategórie ${f.categoryWin}.`
      : "Postavil(a) a odovzdal(a) funkčný prototyp a odprezentoval(a) ho porote.",
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Certificate ids are registration UUIDs; anything else is rejected before it reaches the DB. */
export function isCertificateId(id: string): boolean {
  return UUID_RE.test(id);
}
