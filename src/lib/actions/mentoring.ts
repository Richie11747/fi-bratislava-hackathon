"use server";

import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { getMembership } from "@/lib/db/queries/teams";
import { formObject } from "@/lib/validations/common";
import { slotIdSchema } from "@/lib/validations/mentoring";
import { loadHackathon, lockTeamAndCount, requireApprovedRegistration, revalidateHackathon } from "./context";
import { ActionError, runAction, success, type ActionState } from "./result";

const { mentorSlots } = schema;

/** The slot plus the caller's team in its hackathon; mentoring is booked by teams, during the event. */
async function slotContext(slotId: string) {
  const user = await requireUser();
  const [slot] = await db().select().from(mentorSlots).where(eq(mentorSlots.id, slotId)).limit(1);
  if (!slot) throw new ActionError("Termín neexistuje.");
  const h = await loadHackathon(slot.hackathonId);
  const membership = await getMembership(h.id, user.id);
  if (!membership) throw new ActionError("Mentoring si rezervuje tím. Najprv sa pridaj do tímu.");
  return { user, slot, h, teamId: membership.teamId };
}

export async function bookMentorSlot(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { slotId } = slotIdSchema.parse(formObject(fd));
    const { user, slot, h, teamId } = await slotContext(slotId);
    const now = new Date();
    if (h.status !== "live") throw new ActionError("Mentoring sa dá rezervovať iba počas hackathonu.");
    if (slot.startsAt <= now) throw new ActionError("Tento termín už začal.");

    await requireApprovedRegistration(h.id, user.id);

    const booked = await db().transaction(async (tx) => {
      await lockTeamAndCount(tx, teamId); // two members clicking at once: still one booking per team
      const upcoming = await tx.$count(
        mentorSlots,
        and(eq(mentorSlots.hackathonId, h.id), eq(mentorSlots.bookedByTeamId, teamId), gt(mentorSlots.startsAt, now)),
      );
      if (upcoming > 0)
        throw new ActionError("Tím už má rezervovaný termín. Ďalší si môžete vziať po ňom alebo ho zrušte.");
      // only if still free: two teams clicking at once cannot both get it
      return tx
        .update(mentorSlots)
        .set({ bookedByTeamId: teamId })
        .where(and(eq(mentorSlots.id, slot.id), isNull(mentorSlots.bookedByTeamId)))
        .returning({ id: mentorSlots.id });
    });
    if (booked.length === 0) throw new ActionError("Termín medzitým obsadil iný tím.");

    await audit({ actorId: user.id, hackathonId: h.id, action: "book", entity: "mentor_slot", entityId: slot.id });
    revalidateHackathon(h.slug);
    return success("Mentoring je rezervovaný.");
  });
}

export async function cancelMentorSlot(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { slotId } = slotIdSchema.parse(formObject(fd));
    const { user, slot, h, teamId } = await slotContext(slotId);
    if (slot.bookedByTeamId !== teamId) throw new ActionError("Tento termín nemá rezervovaný tvoj tím.");
    if (slot.startsAt <= new Date()) throw new ActionError("Termín už začal, nedá sa zrušiť.");
    await db()
      .update(mentorSlots)
      .set({ bookedByTeamId: null })
      .where(and(eq(mentorSlots.id, slot.id), eq(mentorSlots.bookedByTeamId, teamId)));
    await audit({ actorId: user.id, hackathonId: h.id, action: "cancel", entity: "mentor_slot", entityId: slot.id });
    revalidateHackathon(h.slug);
    return success("Rezervácia je zrušená.");
  });
}
