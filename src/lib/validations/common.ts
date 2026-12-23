import { z } from "zod";
import { parseLocalDateTime } from "@/lib/time";

/** FormData → plain object (string values only; files are read separately). */
export function formObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of fd.entries()) if (typeof value === "string") out[key] = value;
  return out;
}

export const uuid = z.uuid("Neplatný identifikátor.");

/** Optional free text: empty → null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maximálne ${max} znakov.`)
    .optional()
    .transform((v) => (v ? v : null));

export const requiredText = (min: number, max: number, label = "Pole") =>
  z
    .string()
    .trim()
    .min(min, `${label}: zadaj aspoň ${min} ${min === 1 ? "znak" : min < 5 ? "znaky" : "znakov"}.`)
    .max(max, `${label}: maximálne ${max} znakov.`);

export const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || (/^https?:\/\//i.test(v) && URL.canParse(v)), "Zadaj platnú URL začínajúcu https://");

/** Discord invite: https on discord.gg or discord.com only, so the field can't become a phishing link. */
export const optionalDiscordUrl = optionalUrl.refine((v) => {
  if (v === null) return true;
  const u = new URL(v);
  return u.protocol === "https:" && ["discord.gg", "discord.com", "www.discord.com"].includes(u.hostname);
}, "Zadaj pozvánku na Discord (https://discord.gg/…)");

export const optionalUuid = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || uuid.safeParse(v).success, "Neplatná hodnota.");

export const checkbox = z.preprocess((v) => v === "on" || v === "true", z.boolean());

/** `<input type="datetime-local">` in Bratislava time → Date | null. */
export const optionalLocalDate = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const d = parseLocalDateTime(v);
    if (!d) {
      ctx.addIssue({ code: "custom", message: "Neplatný dátum." });
      return z.NEVER;
    }
    return d;
  });

export const requiredLocalDate = optionalLocalDate.refine((v) => v !== null, "Zadaj dátum a čas.");

export const intInRange = (min: number, max: number) =>
  z.coerce.number().int("Zadaj celé číslo.").min(min, `Minimum je ${min}.`).max(max, `Maximum je ${max}.`);
