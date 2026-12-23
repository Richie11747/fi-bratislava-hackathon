"use server";

import { after } from "next/server";
import { and, eq } from "drizzle-orm";
import { audit } from "@/lib/audit";
import { CONTACT_EMAIL } from "@/lib/contact";
import { db, schema } from "@/lib/db";
import { emails, sendEmail } from "@/lib/email";
import { missingHackathonFacts } from "@/lib/legal";
import { deleteChildSchema } from "@/lib/validations/hackathon";
import { formObject } from "@/lib/validations/common";
import { addHostSchema, hackathonKindSchema } from "@/lib/validations/host";
import { hackathonIdSchema } from "@/lib/validations/team";
import { absoluteUrl, adminContext, organizerContext, requireNotCompeting, revalidateAdmin } from "./context";
import { ActionError, runAction, success, type ActionState } from "./result";

/** People who manage one hackathon (hosts) and the approval before it is published. */

const { hackathonHosts, hackathons, profiles } = schema;

/** The host says the draft is ready. Organizers open the registration (setHackathonStatus). */
export async function requestReview(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = hackathonIdSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    if (h.status !== "draft") throw new ActionError("Hackathon je už zverejnený.");
    const missing = missingHackathonFacts(h);
    if (missing.length > 0) throw new ActionError(`Najprv doplň v Nastavení: ${missing.join(", ")}.`);
    if (!h.startsAt || !h.submissionDeadline || !h.registrationClosesAt)
      throw new ActionError("Najprv nastav termíny: uzávierku registrácie, štart a deadline odovzdania.");
    if (h.reviewRequestedAt) return success("Hackathon už čaká na schválenie.");
    await db().update(hackathons).set({ reviewRequestedAt: new Date() }).where(eq(hackathons.id, h.id));
    await audit({ actorId: user.id, hackathonId: h.id, action: "request_review", entity: "hackathon", entityId: h.id });
    if (CONTACT_EMAIL)
      after(() =>
        sendEmail({
          to: CONTACT_EMAIL!,
          ...emails.hostReviewRequested({ title: h.title, url: absoluteUrl(`/admin/hackathons/${h.id}`) }),
        }),
      );
    revalidateAdmin(h);
    return success("Odoslané na schválenie. Dáme ti vedieť e-mailom.");
  });
}

// ---------- organizer only ----------

export async function setHackathonKind(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = hackathonKindSchema.parse(formObject(fd));
    const { user, h } = await organizerContext(input.hackathonId);
    await db().update(hackathons).set({ kind: input.kind }).where(eq(hackathons.id, h.id));
    await audit({
      actorId: user.id,
      hackathonId: h.id,
      action: "update",
      entity: "hackathon_kind",
      entityId: h.id,
      metadata: { from: h.kind, to: input.kind },
    });
    revalidateAdmin(h);
    return success("Typ uložený.");
  });
}

/** Gives an existing account access to this one hackathon. Its global role does not change. */
export async function addHost(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = addHostSchema.parse(formObject(fd));
    const { user, h } = await organizerContext(input.hackathonId);
    const [profile] = await db().select({ id: profiles.id }).from(profiles).where(eq(profiles.email, input.email));
    if (!profile) throw new ActionError("Účet s týmto e-mailom neexistuje. Hostiteľ sa musí najprv raz prihlásiť.");
    await requireNotCompeting(h.id, profile.id, "Tento človek v hackathone súťaží, nemôže byť hostiteľom.");
    await db().insert(hackathonHosts).values({ hackathonId: h.id, userId: profile.id }).onConflictDoNothing();
    await audit({ actorId: user.id, hackathonId: h.id, action: "assign", entity: "host", entityId: profile.id });
    revalidateAdmin(h);
    return success("Hostiteľ pridaný.");
  });
}

export async function removeHost(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = deleteChildSchema.parse(formObject(fd));
    const { user, h } = await organizerContext(input.hackathonId);
    await db()
      .delete(hackathonHosts)
      .where(and(eq(hackathonHosts.id, input.id), eq(hackathonHosts.hackathonId, h.id)));
    await audit({ actorId: user.id, hackathonId: h.id, action: "unassign", entity: "host", entityId: input.id });
    revalidateAdmin(h);
    return success("Hostiteľ odobratý.");
  });
}
