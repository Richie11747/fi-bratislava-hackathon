import { describe, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";

// Real Postgres (PGlite) with the demo data; the sign-in service is faked to fail or work.
process.env.DATABASE_URL = "";
process.env.NEXT_PHASE = "phase-production-build";

let demo = true;
let me = { id: "", email: "x@example.com", profile: { role: "participant", fullName: "Test" } };
const deleteUser = vi.fn();
vi.mock("@/lib/env", async (original) => ({ ...(await original<object>()), isDemoMode: () => demo }));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => me }));
vi.mock("@/lib/demo/auth", () => ({ clearDemoSession: async () => {} }));
vi.mock("@/lib/storage", () => ({ removePitchDecks: async () => {} }));
vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: () => ({ auth: { admin: { deleteUser } } }),
  createClient: async () => ({ auth: { signOut: async () => {} } }),
}));

const { db, schema } = await import("@/lib/db");
const { DEMO_IDS } = await import("@/lib/demo/seed");
const { deleteAccount } = await import("./account");
const { profiles } = schema;

const form = () => {
  const fd = new FormData();
  fd.set("confirm", "ZMAZAŤ");
  return fd;
};
const exists = (id: string) => db().$count(profiles, eq(profiles.id, id));

describe("deleteAccount", { timeout: 30_000 }, () => {
  it("says so and keeps the account usable when the sign-in account can't be deleted; a retry works", async () => {
    const id = DEMO_IDS.eva;
    expect(await exists(id)).toBe(1);
    me = { ...me, id };
    demo = false;

    deleteUser.mockResolvedValueOnce({ error: { message: "down", status: 500 } });
    expect((await deleteAccount({}, form())).ok).toBe(false);
    expect(await exists(id)).toBe(1);

    // Supabase removes the row in auth.users; the profile goes with it (foreign key, on delete cascade)
    deleteUser.mockImplementationOnce(async (userId: string) => {
      await db().execute(sql`delete from auth.users where id = ${userId}`);
      return { error: null };
    });
    await expect(deleteAccount({}, form())).rejects.toThrow("NEXT_REDIRECT");
    expect(await exists(id)).toBe(0);
  });
});
