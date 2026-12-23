import { beforeAll, describe, expect, it } from "vitest";
import { count, eq } from "drizzle-orm";

// Real Postgres (PGlite) seeded with the demo data, in memory: the same switch `next build` uses.
process.env.DATABASE_URL = "";
process.env.NEXT_PHASE = "phase-production-build";

const { db, schema } = await import("@/lib/db");
const { DEMO_IDS } = await import("@/lib/demo/seed");
const { applyRetention, planRetention } = await import("./retention");

const { hackathons, registrations, results, submissions, teams } = schema;
const MONTH = 31 * 86_400_000;

async function countOf(table: typeof registrations | typeof teams, hackathonId: string) {
  const [row] = await db().select({ n: count() }).from(table).where(eq(table.hackathonId, hackathonId));
  return row.n;
}

/** A team with a submitted project that ended up 9th. */
async function publishedLoser() {
  const [team] = await db()
    .insert(teams)
    .values({ hackathonId: DEMO_IDS.past, name: "Deviaty", inviteCode: "DEVIATY9", leaderId: DEMO_IDS.eva })
    .returning({ id: teams.id });
  const [project] = await db()
    .insert(submissions)
    .values({ teamId: team.id, hackathonId: DEMO_IDS.past, title: "Deviaty", submittedAt: pastEnd })
    .returning({ id: submissions.id });
  await db()
    .insert(results)
    .values({ hackathonId: DEMO_IDS.past, submissionId: project.id, rank: 9, publishedAt: pastEnd });
  return team.id;
}

let pastEnd: Date;
beforeAll(async () => {
  const [h] = await db().select({ endsAt: hackathons.endsAt }).from(hackathons).where(eq(hackathons.id, DEMO_IDS.past));
  pastEnd = h.endsAt!;
}); // the first query waits for the demo DB to be created and seeded

describe("data retention on the demo database", { timeout: 30_000 }, () => {
  it("deletes nothing within 3 months of the end", async () => {
    const plan = await planRetention(new Date(pastEnd.getTime() + 2 * MONTH));
    expect(plan.items).toEqual([]);
  });

  it("after 3 months removes registrations and the teams without a placement, keeps the winners", async () => {
    const now = new Date(pastEnd.getTime() + 4 * MONTH);
    const liveRegs = await countOf(registrations, DEMO_IDS.live);
    const pastTeams = await countOf(teams, DEMO_IDS.past);
    // a published place outside the podium is not a win: without this team's project the test would prove nothing
    const loser = await publishedLoser();

    const plan = await planRetention(now);
    expect(plan.items).toHaveLength(1);
    expect(plan.items[0]).toMatchObject({ hackathonId: DEMO_IDS.past, stage: "registrations" });
    expect(plan.items[0].registrations).toBeGreaterThan(0);

    await applyRetention(now);
    expect(await countOf(registrations, DEMO_IDS.past)).toBe(0);
    const left = await countOf(teams, DEMO_IDS.past);
    expect(left).toBe(pastTeams + 1 - plan.items[0].teams);
    expect(left).toBeGreaterThan(0); // winners stay as the prize record
    expect(await db().$count(teams, eq(teams.id, loser))).toBe(0);
    expect(await countOf(registrations, DEMO_IDS.live)).toBe(liveRegs); // running hackathon untouched

    expect((await planRetention(now)).items).toEqual([]); // idempotent
  });

  it("after 5 years removes the winners' teams too", async () => {
    await applyRetention(new Date(pastEnd.getTime() + 61 * MONTH));
    expect(await countOf(teams, DEMO_IDS.past)).toBe(0);
    expect(await countOf(teams, DEMO_IDS.live)).toBeGreaterThan(0);
  });
});
