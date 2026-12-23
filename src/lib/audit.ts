import "server-only";
import { db, schema } from "@/lib/db";

/** Records an organizer/admin action. Never blocks the action itself. */
export async function audit(entry: {
  actorId: string | null;
  hackathonId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    await db()
      .insert(schema.auditLog)
      .values({
        actorId: entry.actorId,
        hackathonId: entry.hackathonId ?? null,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        metadata: entry.metadata ?? null,
      });
  } catch (err) {
    console.error("[audit] failed", err);
  }
}
