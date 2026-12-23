import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { getSessionUser } from "@/lib/auth/session";
import { csvResponse } from "@/lib/csv";
import { listParticipants } from "@/lib/db/queries/admin";
import { hackathonForExport } from "../../export-access";

const STATUS: Record<string, string> = {
  approved: "registrovaný",
  pending: "čaká",
  rejected: "zamietnutý",
  withdrawn: "odhlásený",
};

/** Participant contacts as CSV (organizers only). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const h = await hackathonForExport((await params).id);
  if (h instanceof NextResponse) return h;

  const rows = await listParticipants(h.id);
  // names and e-mails leave the platform here: keep a record of who took them
  const user = await getSessionUser();
  await audit({
    actorId: user?.id ?? null,
    hackathonId: h.id,
    action: "export",
    entity: "participants",
    metadata: { rows: rows.length },
  });
  return csvResponse(
    `ucastnici-${h.slug}.csv`,
    [
      "Meno",
      "E-mail",
      "Stav",
      "Tím",
      "Rola v tíme",
      "Zručnosti",
      "LinkedIn",
      "GitHub",
      "GitHub overený",
      "Web",
      "Registrácia",
      "18+",
      "Súhlas: novinky",
      "Súhlas: záznamy",
      "Súhlas: partneri",
    ],
    rows.map((r) => [
      r.fullName,
      r.email,
      STATUS[r.status] ?? r.status,
      r.teamName,
      r.teamRole === "leader" ? "líder" : r.teamRole ? "člen" : null,
      r.skills.join(", "),
      r.linkedinUrl,
      r.githubUrl,
      r.githubVerifiedAt ? "áno" : "nie",
      r.websiteUrl,
      r.registeredAt.toISOString().slice(0, 10),
      ...[r.confirmedAdultAt, r.newsletterConsentAt, r.mediaConsentAt, r.partnersConsentAt].map((at) =>
        at ? "áno" : "nie",
      ),
    ]),
  );
}
