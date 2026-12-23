"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { consentTimes } from "@/lib/consents";
import { db, schema } from "@/lib/db";
import { mayCompete } from "@/lib/auth/hackathon-access";
import { requireUser } from "@/lib/auth/session";
import { getRegistration } from "@/lib/db/queries/hackathons";
import { getMembership } from "@/lib/db/queries/teams";
import { emails, sendEmail } from "@/lib/email";
import { registrationOnHold } from "@/lib/hackathon/launch";
import { isRegistrationOpen } from "@/lib/hackathon/rules";
import { LEGAL } from "@/lib/legal";
import { formObject } from "@/lib/validations/common";
import { consentsSchema, hackathonIdSchema, registrationSchema } from "@/lib/validations/team";
import { absoluteUrl, loadHackathon, revalidateHackathon, revokePendingRequests } from "./context";
import { ActionError, runAction, success, type ActionState } from "./result";

const { registrations } = schema;

export async function registerForHackathon(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const input = registrationSchema.parse(formObject(fd));
    const h = await loadHackathon(input.hackathonId);
    if (!isRegistrationOpen(h)) throw new ActionError("Registrácia je momentálne zatvorená.");
    if (registrationOnHold(h)) throw new ActionError("Registráciu otvoríme, keď budú potvrdené podmienky hackathonu.");

    if (!(await mayCompete(user, h.id)))
      throw new ActionError("Porota, mentori a organizátori tohto hackathonu v ňom nesúťažia.");

    const existing = await getRegistration(h.id, user.id);
    if (existing?.status === "approved") return success("Registráciu už máš.");
    if (existing?.status === "rejected") throw new ActionError("Registrácia bola zamietnutá. Kontaktuj organizátorov.");

    const now = new Date();
    const values = {
      acceptedRulesAt: now,
      acceptedPrivacyAt: now,
      confirmedAdultAt: now,
      termsVersion: LEGAL.version,
      ...consentTimes(input, existing, now),
    };
    if (existing) {
      await db()
        .update(registrations)
        .set({ status: "approved", ...values })
        .where(eq(registrations.id, existing.id));
    } else {
      await db()
        .insert(registrations)
        .values({ hackathonId: h.id, userId: user.id, ...values });
    }

    await sendEmail({
      to: user.email,
      ...emails.registered({ hackathonTitle: h.title, url: absoluteUrl(`/hackathons/${h.slug}`) }),
    });
    revalidateHackathon(h.slug);
    return success("Registrácia je hotová! Teraz si vytvor tím alebo sa pridaj k existujúcemu.");
  });
}

/** The signed-in user changes or withdraws the voluntary consents of one of their registrations. */
export async function updateConsents(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const input = consentsSchema.parse(formObject(fd));
    const mine = and(eq(registrations.id, input.registrationId), eq(registrations.userId, user.id));
    const [existing] = await db().select().from(registrations).where(mine).limit(1);
    if (!existing) throw new ActionError("Registrácia neexistuje.");
    await db()
      .update(registrations)
      .set(consentTimes(input, existing, new Date()))
      .where(mine);
    revalidatePath("/profile");
    return success("Súhlasy uložené.");
  });
}

export async function withdrawRegistration(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const { hackathonId } = hackathonIdSchema.parse(formObject(fd));
    const h = await loadHackathon(hackathonId);
    if (await getMembership(h.id, user.id)) throw new ActionError("Najprv opusti svoj tím.");
    // Only an active registration: withdrawing a rejected one would let the person register again.
    const withdrawn = await db()
      .update(registrations)
      .set({ status: "withdrawn" })
      .where(
        and(
          eq(registrations.hackathonId, h.id),
          eq(registrations.userId, user.id),
          inArray(registrations.status, ["approved", "pending"]),
        ),
      )
      .returning({ id: registrations.id });
    if (withdrawn.length === 0) throw new ActionError("Nemáš aktívnu registráciu.");
    await db().transaction((tx) => revokePendingRequests(tx, h.id, user.id));
    revalidateHackathon(h.slug);
    return success("Registrácia bola zrušená.");
  });
}
