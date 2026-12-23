import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const { hackathonHosts, profiles } = schema;

/** Accounts that manage this hackathon as hosts. Admin only: has e-mails. */
export function listHosts(hackathonId: string) {
  return db()
    .select({ id: hackathonHosts.id, userId: profiles.id, fullName: profiles.fullName, email: profiles.email })
    .from(hackathonHosts)
    .innerJoin(profiles, eq(profiles.id, hackathonHosts.userId))
    .where(eq(hackathonHosts.hackathonId, hackathonId))
    .orderBy(asc(hackathonHosts.createdAt));
}
