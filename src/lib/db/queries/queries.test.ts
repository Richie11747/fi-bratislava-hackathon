import { describe, expect, it, vi } from "vitest";
import { and, eq, isNotNull } from "drizzle-orm";

// Real Postgres (PGlite) with the demo data.
process.env.DATABASE_URL = "";
process.env.NEXT_PHASE = "phase-production-build";
vi.mock("@/lib/env", async (original) => ({ ...(await original<object>()), isDemoMode: () => true }));

const { db, schema } = await import("@/lib/db");
const { DEMO_IDS } = await import("@/lib/demo/seed");
const { getHackathonStats } = await import("./hackathons");
const { getLiveLeaderboard } = await import("./event");
const { exportMyData } = await import("./my-data");
const { submissions } = schema;

describe("queries on the demo data", { timeout: 30_000 }, () => {
  it("counts only submitted projects, not drafts", async () => {
    const all = await db().$count(submissions, eq(submissions.hackathonId, DEMO_IDS.live));
    const submitted = await db().$count(
      submissions,
      and(eq(submissions.hackathonId, DEMO_IDS.live), isNotNull(submissions.submittedAt)),
    );
    expect(submitted).toBeLessThan(all);
    expect((await getHackathonStats(DEMO_IDS.live)).submitted).toBe(submitted);
  });

  it("never shows more judges than expected (organizers score without an assignment)", async () => {
    const { rows } = await getLiveLeaderboard(DEMO_IDS.past);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.judgesExpected).toBeGreaterThanOrEqual(r.judgeCount);
  });

  it("exports a judge's own scores and a participant's project description", async () => {
    const judge = await exportMyData(DEMO_IDS.judge, "x@example.com");
    expect(judge.judging.assignments.length).toBeGreaterThan(0);
    expect(judge.judging.scores.length).toBeGreaterThan(0);
    const jana = await exportMyData(DEMO_IDS.jana, "jana@demo.example");
    expect(jana.judging.scores).toEqual([]);
    expect(jana.teams[0]).toHaveProperty("projectDescription");
  });
});
