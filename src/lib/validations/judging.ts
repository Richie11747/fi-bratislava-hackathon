import { z } from "zod";
import { intInRange, optionalText, optionalUuid, requiredText, uuid } from "./common";

export const criterionSchema = z.object({
  hackathonId: uuid,
  name: requiredText(2, 80, "Názov"),
  description: optionalText(300),
  weight: intInRange(1, 100),
  maxScore: intInRange(1, 100),
});

export const updateCriterionSchema = criterionSchema.extend({ id: uuid });

export const assignJudgeSchema = z.object({
  hackathonId: uuid,
  email: z.string().trim().toLowerCase().email("Zadaj platný e-mail."),
  categoryId: optionalUuid,
});

/**
 * Score form fields are named per criterion: `score.<criterionId>` (required) and `comment.<criterionId>`.
 * Parsed against the hackathon's actual criteria, so a judge cannot score criteria that do not exist
 * or go over a criterion's max.
 */
export function parseScoreForm(
  form: Record<string, string>,
  criteria: { id: string; name: string; maxScore: number }[],
) {
  const errors: Record<string, string> = {};
  const values: { criterionId: string; value: number; comment: string | null }[] = [];
  for (const c of criteria) {
    const raw = form[`score.${c.id}`];
    const n = raw === undefined || raw === "" ? NaN : Number(raw);
    if (!Number.isInteger(n) || n < 0 || n > c.maxScore) {
      errors[`score.${c.id}`] = `Ohodnoť „${c.name}“ (0–${c.maxScore}).`;
      continue;
    }
    const comment = (form[`comment.${c.id}`] ?? "").trim().slice(0, 1000);
    values.push({ criterionId: c.id, value: n, comment: comment || null });
  }
  return { values, errors };
}
