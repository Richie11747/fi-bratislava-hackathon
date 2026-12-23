import { beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";

// Real Postgres (PGlite) seeded with the demo data, in memory; only the signed-in user is faked.
process.env.DATABASE_URL = "";
process.env.NEXT_PHASE = "phase-production-build";

let me = { id: "", email: "", profile: { role: "participant", fullName: "Test" } };
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => me, requireRole: async () => me }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/server", () => ({ after: () => {} }));

const { db, schema } = await import("@/lib/db");
const { DEMO_IDS } = await import("@/lib/demo/seed");
const { registerForHackathon, withdrawRegistration } = await import("./registration");
const { inviteByEmail, requestToJoin, respondToJoinRequest } = await import("./teams");
const { saveSubmission } = await import("./submissions");
const { addMentorSlot, assignJudge, deleteCriterion, publishResults, removeJudge, setRegistrationStatus } =
  await import("./admin");
const { updateCriterion } = await import("./admin-manage");

const { registrations, teamMembers, joinRequests, teams, profiles, submissions, hackathons, results, scores } = schema;
const { judgeAssignments, judgingCriteria } = schema;
const H = DEMO_IDS.live;

const signIn = (id: string, role = "participant") => {
  me = { id, email: `${id}@example.com`, profile: { role, fullName: "Test" } };
};
const form = (values: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
};
const setStatus = (userId: string, status: "approved" | "rejected") =>
  db()
    .update(registrations)
    .set({ status })
    .where(and(eq(registrations.hackathonId, H), eq(registrations.userId, userId)));
async function statusOf(userId: string) {
  const [r] = await db()
    .select({ status: registrations.status })
    .from(registrations)
    .where(and(eq(registrations.hackathonId, H), eq(registrations.userId, userId)));
  return r?.status;
}
const [janaTeam] = await db()
  .select({ id: teams.id })
  .from(teams)
  .where(and(eq(teams.leaderId, DEMO_IDS.jana), eq(teams.hackathonId, H)));

beforeEach(async () => {
  await setStatus(DEMO_IDS.tomas, "approved");
  await setStatus(DEMO_IDS.jana, "approved");
});

describe("a rejected participant", { timeout: 30_000 }, () => {
  it("can't come back by withdrawing and registering again", async () => {
    await setStatus(DEMO_IDS.tomas, "rejected");
    signIn(DEMO_IDS.tomas);
    expect((await withdrawRegistration({}, form({ hackathonId: H }))).ok).toBe(false);
    const again = await registerForHackathon(
      {},
      form({ hackathonId: H, acceptRules: "on", acknowledgePrivacy: "on", confirmAdult: "on" }),
    );
    expect(again.ok).toBe(false);
    expect(await statusOf(DEMO_IDS.tomas)).toBe("rejected");
  });

  it("can't change the project or invite people", async () => {
    await setStatus(DEMO_IDS.jana, "rejected");
    signIn(DEMO_IDS.jana);
    const before = await db().select().from(submissions).where(eq(submissions.teamId, janaTeam.id));
    const saved = await saveSubmission({}, form({ teamId: janaTeam.id, title: "Iný názov", intent: "save" }));
    expect(saved).toMatchObject({ ok: false, message: "Najprv sa zaregistruj na hackathon." });
    expect(await db().select().from(submissions).where(eq(submissions.teamId, janaTeam.id))).toEqual(before);
    expect((await inviteByEmail({}, form({ teamId: janaTeam.id, email: "x@example.com" }))).ok).toBe(false);
  });

  it("can't be accepted into a team", async () => {
    const [request] = await db()
      .select({ id: joinRequests.id })
      .from(joinRequests)
      .where(and(eq(joinRequests.teamId, janaTeam.id), eq(joinRequests.userId, DEMO_IDS.tomas)));
    await setStatus(DEMO_IDS.tomas, "rejected");
    signIn(DEMO_IDS.jana);
    const r = await respondToJoinRequest({}, form({ requestId: request.id, decision: "accept" }));
    expect(r).toMatchObject({ ok: false, message: "Tento účastník už nemá platnú registráciu." });
    const n = await db().$count(
      teamMembers,
      and(eq(teamMembers.teamId, janaTeam.id), eq(teamMembers.userId, DEMO_IDS.tomas)),
    );
    expect(n).toBe(0);
  });
});

describe("withdrawing", { timeout: 30_000 }, () => {
  it("voids pending join requests; registering again works", async () => {
    signIn(DEMO_IDS.tomas);
    expect((await withdrawRegistration({}, form({ hackathonId: H }))).ok).toBe(true);
    const pending = and(eq(joinRequests.userId, DEMO_IDS.tomas), eq(joinRequests.status, "pending"));
    expect(await db().$count(joinRequests, pending)).toBe(0);
    const again = await registerForHackathon(
      {},
      form({ hackathonId: H, acceptRules: "on", acknowledgePrivacy: "on", confirmAdult: "on" }),
    );
    expect(again.ok).toBe(true);
    expect((await requestToJoin({}, form({ teamId: janaTeam.id }))).ok).toBe(true);
  });
});

describe("invitations by e-mail", { timeout: 30_000 }, () => {
  it("stop after 20 an hour", async () => {
    signIn(DEMO_IDS.jana);
    const results = [];
    for (let i = 0; i < 21; i++)
      results.push(await inviteByEmail({}, form({ teamId: janaTeam.id, email: `p${i}@example.com` })));
    expect(results.slice(0, 20).every((r) => r.ok)).toBe(true);
    expect(results[20]).toMatchObject({ ok: false, message: expect.stringContaining("Priveľa pokusov") });
  });
});

describe("mentors", { timeout: 30_000 }, () => {
  it("can't be people who compete in the same hackathon", async () => {
    const [jana] = await db().select().from(profiles).where(eq(profiles.id, DEMO_IDS.jana));
    signIn(DEMO_IDS.organizer, "organizer");
    const r = await addMentorSlot(
      {},
      form({ hackathonId: H, email: jana.email, startsAt: "2030-01-01T10:00", endsAt: "2030-01-01T10:30" }),
    );
    expect(r).toMatchObject({ ok: false, message: expect.stringContaining("súťaží") });
    const [after] = await db().select({ role: profiles.role }).from(profiles).where(eq(profiles.id, DEMO_IDS.jana));
    expect(after.role).toBe("participant");
  });
});

describe("the jury", { timeout: 30_000 }, () => {
  it("a scored criterion can't be deleted or lowered below a given score; a removed judge takes the scores along", async () => {
    signIn(DEMO_IDS.organizer, "organizer");
    const [criterion] = await db().select().from(judgingCriteria).where(eq(judgingCriteria.hackathonId, H));
    const [project] = await db().select().from(submissions).where(eq(submissions.hackathonId, H));
    const [seat] = await db()
      .select()
      .from(judgeAssignments)
      .where(and(eq(judgeAssignments.hackathonId, H), eq(judgeAssignments.judgeId, DEMO_IDS.judge)));
    const score = { submissionId: project.id, criterionId: criterion.id, value: 8 };
    await db()
      .insert(scores)
      .values([
        { ...score, judgeId: DEMO_IDS.judge },
        { ...score, judgeId: DEMO_IDS.organizer },
      ]);
    const elsewhere = await db().$count(scores, eq(scores.judgeId, DEMO_IDS.judge));

    const del = await deleteCriterion({}, form({ hackathonId: H, id: criterion.id }));
    expect(del).toMatchObject({ ok: false, message: expect.stringContaining("nedá zmazať") });
    const lower = await updateCriterion(
      {},
      form({ hackathonId: H, id: criterion.id, name: criterion.name, weight: "30", maxScore: "5" }),
    );
    expect(lower).toMatchObject({ ok: false, message: expect.stringContaining("8 b.") });

    expect((await removeJudge({}, form({ hackathonId: H, id: seat.id }))).ok).toBe(true);
    const left = await db().select().from(scores).where(eq(scores.submissionId, project.id));
    expect(left.map((s) => s.judgeId)).toEqual([DEMO_IDS.organizer]);
    // other hackathons keep theirs
    expect(await db().$count(scores, eq(scores.judgeId, DEMO_IDS.judge))).toBe(elsewhere - 1);
  });

  it("a host can't try out a long list of e-mails", async () => {
    signIn(DEMO_IDS.host);
    const answers = [];
    for (let i = 0; i < 21; i++)
      answers.push(await assignJudge({}, form({ hackathonId: DEMO_IDS.hosted, email: `n${i}@example.com` })));
    expect(answers[19]).toMatchObject({ message: expect.stringContaining("neexistuje") });
    expect(answers[20]).toMatchObject({ message: expect.stringContaining("Priveľa pokusov") });
  });
});

describe("organizers", { timeout: 30_000 }, () => {
  it("can't bring back somebody who left on their own", async () => {
    signIn(DEMO_IDS.tomas);
    expect((await withdrawRegistration({}, form({ hackathonId: H }))).ok).toBe(true);
    const [r] = await db()
      .select({ id: registrations.id })
      .from(registrations)
      .where(and(eq(registrations.hackathonId, H), eq(registrations.userId, DEMO_IDS.tomas)));
    signIn(DEMO_IDS.organizer, "organizer");
    const back = await setRegistrationStatus({}, form({ hackathonId: H, id: r.id, status: "approved" }));
    expect(back).toMatchObject({ ok: false, message: expect.stringContaining("sám odhlásil") });
    expect(await statusOf(DEMO_IDS.tomas)).toBe("withdrawn");
  });

  it("can't publish results before the jury scored anything, so nobody wins with 0 points", async () => {
    signIn(DEMO_IDS.organizer, "organizer");
    await db().delete(scores);
    await db().update(submissions).set({ submittedAt: new Date() }).where(eq(submissions.hackathonId, H));
    await db().update(hackathons).set({ status: "judging" }).where(eq(hackathons.id, H));
    const r = await publishResults({}, form({ hackathonId: H }));
    expect(r).toMatchObject({ ok: false, message: expect.stringContaining("Porota ešte nič neohodnotila") });
    expect(await db().$count(results, eq(results.hackathonId, H))).toBe(0);
  });
});
