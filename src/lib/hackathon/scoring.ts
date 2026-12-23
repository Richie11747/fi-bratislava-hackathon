/**
 * Pure scoring math, shared by the judge screens, the admin ranking preview and the public results.
 * Each criterion is averaged over the judges who scored it, normalized by its max score,
 * then weighted. The total is on a 0–100 scale.
 */

type CriterionLike = { id: string; weight: number; maxScore: number };
type ScoreLike = { submissionId: string; judgeId: string; criterionId: string; value: number };

type SubmissionScore = {
  submissionId: string;
  /** Average per criterion id, on the criterion's own scale (0 when nobody scored it). */
  byCriterion: Record<string, number>;
  /** Weighted total, 0–100, one decimal. */
  total: number;
  /** Judges who scored every criterion. */
  judgeCount: number;
};

export function scoreSubmissions(
  criteria: CriterionLike[],
  scores: ScoreLike[],
  submissionIds: string[],
): SubmissionScore[] {
  const sums = new Map<string, { sum: number; n: number }>();
  const perJudge = new Map<string, Set<string>>(); // "submission:judge" -> criteria scored
  for (const s of scores) {
    const key = `${s.submissionId}:${s.criterionId}`;
    const acc = sums.get(key) ?? { sum: 0, n: 0 };
    acc.sum += s.value;
    acc.n += 1;
    sums.set(key, acc);
    const jk = `${s.submissionId}:${s.judgeId}`;
    const set = perJudge.get(jk) ?? new Set<string>();
    set.add(s.criterionId);
    perJudge.set(jk, set);
  }

  const totalWeight = criteria.reduce((a, c) => a + c.weight, 0) || 1;
  return submissionIds.map((submissionId) => {
    const byCriterion: Record<string, number> = {};
    let weighted = 0;
    for (const c of criteria) {
      const acc = sums.get(`${submissionId}:${c.id}`);
      const avg = acc ? acc.sum / acc.n : 0;
      byCriterion[c.id] = avg;
      weighted += (c.weight * avg) / (c.maxScore || 1);
    }
    let judgeCount = 0;
    for (const [key, set] of perJudge)
      if (key.startsWith(`${submissionId}:`) && criteria.length > 0 && criteria.every((c) => set.has(c.id)))
        judgeCount += 1;
    return { submissionId, byCriterion, total: Math.round((weighted / totalWeight) * 1000) / 10, judgeCount };
  });
}

/**
 * Ranks rows separately inside each group (e.g. per category), same tie rule as rankByTotal.
 * Rows whose key is null (no category) are left out.
 */
export function rankWithinGroups<T extends { total: number }>(
  rows: T[],
  key: (row: T) => string | null,
): Map<string, (T & { rank: number })[]> {
  const groups = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    if (k === null) continue;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  return new Map([...groups].map(([k, list]) => [k, rankByTotal(list)]));
}

/** Highest total first; ties share a rank (1, 2, 2, 4). */
export function rankByTotal<T extends { total: number }>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.total - a.total);
  let rank = 0;
  return sorted.map((r, i) => {
    if (i === 0 || sorted[i - 1].total !== r.total) rank = i + 1;
    return { ...r, rank };
  });
}
