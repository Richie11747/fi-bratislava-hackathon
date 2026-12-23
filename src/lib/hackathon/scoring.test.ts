import { describe, expect, it } from "vitest";
import { rankByTotal, rankWithinGroups, scoreSubmissions } from "./scoring";

const criteria = [
  { id: "a", weight: 30, maxScore: 10 },
  { id: "b", weight: 70, maxScore: 10 },
];

describe("scoreSubmissions", () => {
  it("averages judges per criterion and weights to 0–100", () => {
    const [r] = scoreSubmissions(
      criteria,
      [
        { submissionId: "s", judgeId: "j1", criterionId: "a", value: 10 },
        { submissionId: "s", judgeId: "j2", criterionId: "a", value: 6 },
        { submissionId: "s", judgeId: "j1", criterionId: "b", value: 5 },
      ],
      ["s"],
    );
    expect(r.byCriterion).toEqual({ a: 8, b: 5 });
    expect(r.total).toBe(59); // 0.3*0.8 + 0.7*0.5 = 0.59
    expect(r.judgeCount).toBe(1); // only j1 scored every criterion
  });

  it("gives 0 to unscored submissions", () => {
    const [r] = scoreSubmissions(criteria, [], ["s"]);
    expect(r.total).toBe(0);
    expect(r.judgeCount).toBe(0);
  });
});

describe("rankByTotal", () => {
  it("sorts descending and shares ranks on ties", () => {
    const ranked = rankByTotal([
      { id: "x", total: 50 },
      { id: "y", total: 80 },
      { id: "z", total: 50 },
      { id: "w", total: 10 },
    ]);
    expect(ranked.map((r) => [r.id, r.rank])).toEqual([
      ["y", 1],
      ["x", 2],
      ["z", 2],
      ["w", 4],
    ]);
  });
});

describe("rankWithinGroups", () => {
  it("ranks each category on its own and skips projects without one", () => {
    const groups = rankWithinGroups(
      [
        { id: "a", cat: "ai", total: 40 },
        { id: "b", cat: "fin", total: 90 },
        { id: "c", cat: "ai", total: 70 },
        { id: "d", cat: null, total: 99 },
      ],
      (r) => r.cat,
    );
    expect([...groups.keys()].sort()).toEqual(["ai", "fin"]);
    expect(groups.get("ai")!.map((r) => [r.id, r.rank])).toEqual([
      ["c", 1],
      ["a", 2],
    ]);
    expect(groups.get("fin")!.map((r) => [r.id, r.rank])).toEqual([["b", 1]]);
  });
});
