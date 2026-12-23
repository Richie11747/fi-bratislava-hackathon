"use server";

import { revalidatePath } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/session";
import { roleChangeProblem } from "@/lib/auth/roles";
import { moveInList } from "@/lib/hackathon/edition";
import { formObject } from "@/lib/validations/common";
import {
  movePublicPersonSchema,
  publicPersonIdSchema,
  publicPersonSchema,
  setRoleSchema,
  updatePublicPersonSchema,
} from "@/lib/validations/people";
import { ActionError, runAction, success, type ActionState } from "./result";

/** Accounts and their roles, and the judges and mentors named on /porota. Organizer-only, audited. */

const { profiles, publicPeople } = schema;

function revalidatePeople() {
  revalidatePath("/admin", "layout");
  revalidatePath("/porota");
}

export async function setUserRole(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const actor = await requireRole("organizer");
    const input = setRoleSchema.parse(formObject(fd));
    const [target] = await db()
      .select({ id: profiles.id, role: profiles.role })
      .from(profiles)
      .where(eq(profiles.id, input.userId));
    if (!target) throw new ActionError("Účet neexistuje.");
    const problem = roleChangeProblem({ id: actor.id, role: actor.profile?.role }, target, input.role);
    if (problem) throw new ActionError(problem);
    if (target.role === input.role) return success("Rola sa nezmenila.");
    await db().update(profiles).set({ role: input.role }).where(eq(profiles.id, target.id));
    await audit({
      actorId: actor.id,
      action: "update",
      entity: "profile_role",
      entityId: target.id,
      metadata: { from: target.role, to: input.role },
    });
    revalidatePeople();
    return success("Rola zmenená.");
  });
}

export async function addPublicPerson(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireRole("organizer");
    const input = publicPersonSchema.parse(formObject(fd));
    const count = await db().$count(publicPeople, eq(publicPeople.kind, input.kind));
    const [p] = await db()
      .insert(publicPeople)
      .values({ ...input, sortOrder: count })
      .returning({ id: publicPeople.id });
    await audit({ actorId: user.id, action: "create", entity: "public_person", entityId: p!.id });
    revalidatePeople();
    return success("Pridané. Zobrazí sa na stránke Porota a mentori.");
  });
}

export async function updatePublicPerson(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireRole("organizer");
    const { id, ...values } = updatePublicPersonSchema.parse(formObject(fd));
    const done = await db()
      .update(publicPeople)
      .set(values)
      .where(eq(publicPeople.id, id))
      .returning({ id: publicPeople.id });
    if (done.length === 0) throw new ActionError("Záznam neexistuje.");
    await audit({ actorId: user.id, action: "update", entity: "public_person", entityId: id });
    revalidatePeople();
    return success("Uložené.");
  });
}

export async function deletePublicPerson(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireRole("organizer");
    const { id } = publicPersonIdSchema.parse(formObject(fd));
    await db().delete(publicPeople).where(eq(publicPeople.id, id));
    await audit({ actorId: user.id, action: "delete", entity: "public_person", entityId: id });
    revalidatePeople();
    return success("Odstránené.");
  });
}

export async function movePublicPerson(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    await requireRole("organizer");
    const { id, direction } = movePublicPersonSchema.parse(formObject(fd));
    await db().transaction(async (tx) => {
      const [person] = await tx.select({ kind: publicPeople.kind }).from(publicPeople).where(eq(publicPeople.id, id));
      if (!person) throw new ActionError("Záznam neexistuje.");
      const rows = await tx
        .select({ id: publicPeople.id })
        .from(publicPeople)
        .where(eq(publicPeople.kind, person.kind))
        .orderBy(asc(publicPeople.sortOrder), asc(publicPeople.createdAt));
      const order = moveInList(
        rows.map((r) => r.id),
        id,
        direction,
      );
      for (const [i, rowId] of order.entries())
        await tx.update(publicPeople).set({ sortOrder: i }).where(eq(publicPeople.id, rowId));
    });
    revalidatePeople();
    return success("Poradie zmenené.");
  });
}
