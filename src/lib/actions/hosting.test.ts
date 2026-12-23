import { describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";

// Real Postgres (PGlite) seeded with the demo data, in memory; only the signed-in user is faked.
process.env.DATABASE_URL = "";
process.env.NEXT_PHASE = "phase-production-build";

let me = { id: "", email: "", profile: { role: "participant", fullName: "Test" } };
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => me,
  getSessionUser: async () => me,
  requireRole: async (role: string) => {
    if (me.profile.role !== role && me.profile.role !== "admin") throw new Error("FORBIDDEN");
    return me;
  },
}));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: () => {},
}));

const { db, schema } = await import("@/lib/db");
const { DEMO_IDS } = await import("@/lib/demo/seed");
const hosting = await import("./hosting");
const admin = await import("./admin");
const { duplicateHackathon } = await import("./admin-manage");
const { registerForHackathon } = await import("./registration");
const { requireAdminArea, requireHackathonManager } = await import("@/lib/auth/hackathon-access");
const { hackathonForExport } = await import("@/app/(admin)/admin/hackathons/[id]/export-access");

const { hackathons, hackathonHosts, judgeAssignments, judgingCriteria } = schema;
const OWN = DEMO_IDS.hosted;
const OTHER = DEMO_IDS.live;

const signIn = (id: string, role = "participant") => {
  me = { id, email: `${id}@example.com`, profile: { role, fullName: "Test" } };
};
const form = (values: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
};
const load = async (id: string) => (await db().select().from(hackathons).where(eq(hackathons.id, id)))[0]!;
/** An action that must not go through: refused with a message, or the caller is sent away. */
async function refused(run: Promise<{ ok?: boolean }>) {
  const result = await run.catch((err: Error) => ({ ok: false, message: err.message }));
  expect(result.ok).toBe(false);
}
const CONSENTS = { acceptRules: "on", acknowledgePrivacy: "on", confirmAdult: "on" };

describe("a host", { timeout: 60_000 }, () => {
  it("sees only their own hackathon", async () => {
    signIn(DEMO_IDS.host);
    expect((await requireAdminArea()).hackathonIds).toEqual([OWN]);
    expect((await requireHackathonManager(OWN)).id).toBe(DEMO_IDS.host);
    await expect(requireHackathonManager(OTHER)).rejects.toThrow("REDIRECT");
  });

  it("exports only their own participants", async () => {
    signIn(DEMO_IDS.host);
    expect(await hackathonForExport(OWN)).toMatchObject({ id: OWN });
    expect(await hackathonForExport(OTHER)).toMatchObject({ status: 403 });
  });

  it("changes nothing in another hackathon", async () => {
    signIn(DEMO_IDS.host);
    const before = await load(OTHER);
    const criteria = await db().$count(judgingCriteria, eq(judgingCriteria.hackathonId, OTHER));
    const id = { hackathonId: OTHER };
    for (const run of [
      admin.updateHackathon({}, form({ ...id, title: "Ukradnutý", minTeamSize: "2", maxTeamSize: "5" })),
      admin.setHackathonStatus({}, form({ ...id, status: "finished" })),
      admin.publishResults({}, form(id)),
      admin.addCriterion({}, form({ ...id, name: "Cudzie kritérium", weight: "10", maxScore: "10" })),
    ]) {
      // valid input, so it is the access check that stops it and not the form validation
      await expect(run).resolves.toMatchObject({ ok: false, message: expect.not.stringContaining("Skontroluj") });
    }
    expect(await load(OTHER)).toEqual(before);
    expect(await db().$count(judgingCriteria, eq(judgingCriteria.hackathonId, OTHER))).toBe(criteria);
  });

  it("can't create, copy, retype or assign, even on their own hackathon", async () => {
    signIn(DEMO_IDS.host);
    const count = await db().$count(hackathons);
    await refused(admin.createHackathon({}, form({ title: "Ďalší hackathon" })));
    await refused(duplicateHackathon({}, form({ hackathonId: OWN, title: "Kópia hackathonu" })));
    await refused(hosting.setHackathonKind({}, form({ hackathonId: OWN, kind: "main" })));
    await refused(hosting.addHost({}, form({ hackathonId: OWN, email: "jana@demo.example" })));
    expect(await db().$count(hackathons)).toBe(count);
    expect(await db().$count(hackathonHosts, eq(hackathonHosts.hackathonId, OWN))).toBe(1);
    expect((await load(OWN)).kind).toBe("hosted");
  });

  it("can't hide a public hackathon as a draft", async () => {
    signIn(DEMO_IDS.host);
    await refused(admin.setHackathonStatus({}, form({ hackathonId: OWN, status: "draft" })));
    expect((await load(OWN)).status).toBe("registration");
  });

  it("doesn't compete in the hackathon they host", async () => {
    signIn(DEMO_IDS.host);
    await refused(registerForHackathon({}, form({ hackathonId: OWN, ...CONSENTS })));
  });
});

describe("a judge", { timeout: 60_000 }, () => {
  it("competes elsewhere, not where they judge", async () => {
    signIn(DEMO_IDS.judge, "judge");
    expect((await registerForHackathon({}, form({ hackathonId: OWN, ...CONSENTS }))).ok).toBe(true);
    const judging = and(eq(judgeAssignments.hackathonId, OTHER), eq(judgeAssignments.judgeId, DEMO_IDS.judge));
    expect(await db().$count(judgeAssignments, judging)).toBe(1);
    await refused(registerForHackathon({}, form({ hackathonId: OTHER, ...CONSENTS })));
  });
});

describe("from a draft to a public hackathon", { timeout: 60_000 }, () => {
  it("is published only by an organizer, and only once the organizer facts are filled in", async () => {
    signIn(DEMO_IDS.organizer, "organizer");
    const [h] = await db()
      .insert(hackathons)
      .values({ title: "Nový ročník", slug: "novy-rocnik", createdBy: DEMO_IDS.organizer })
      .returning({ id: hackathons.id });
    const id = h!.id;
    expect(await hosting.setHackathonKind({}, form({ hackathonId: id, kind: "hosted" }))).toMatchObject({ ok: true });
    expect(await hosting.addHost({}, form({ hackathonId: id, email: "simona@demo.example" }))).toMatchObject({
      ok: true,
    });
    expect(await db().$count(hackathonHosts, eq(hackathonHosts.hackathonId, id))).toBe(1);

    // organizer facts are missing: nobody can publish yet
    const publish = form({ hackathonId: id, status: "registration" });
    expect(await admin.setHackathonStatus({}, publish)).toMatchObject({ ok: false });

    signIn(DEMO_IDS.simona);
    expect(await hosting.requestReview({}, form({ hackathonId: id }))).toMatchObject({ ok: false });
    const day = 86_400_000;
    await db()
      .update(hackathons)
      .set({
        organizerName: "Klub Zrno",
        organizerSeat: "Ukážková 3, Nitra",
        organizerEmail: "klub@example.com",
        registrationClosesAt: new Date(Date.now() + 5 * day),
        startsAt: new Date(Date.now() + 6 * day),
        submissionDeadline: new Date(Date.now() + 7 * day),
      })
      .where(eq(hackathons.id, id));
    expect(await hosting.requestReview({}, form({ hackathonId: id }))).toMatchObject({ ok: true });
    await refused(admin.setHackathonStatus({}, publish));
    expect((await load(id)).status).toBe("draft");

    signIn(DEMO_IDS.organizer, "organizer");
    // outside the demo the site stays a preview until Founder Institute approves it
    vi.stubEnv("DEMO_MODE", "0");
    expect(await admin.setHackathonStatus({}, publish)).toMatchObject({
      ok: false,
      message: expect.stringContaining("Founder Institute"),
    });
    vi.unstubAllEnvs();
    expect(await admin.setHackathonStatus({}, publish)).toMatchObject({ ok: true });
    expect(await load(id)).toMatchObject({ status: "registration", reviewRequestedAt: null });
  });
});
