import { z } from "zod";
import { normalizeGithub, normalizeLinkedin, normalizeWebsite } from "@/lib/profile-links";
import { optionalText, requiredText } from "./common";

/** Skills arrive as one comma-separated field; stored as a trimmed, de-duplicated list (max 12). */
const skillsField = z
  .string()
  .optional()
  .transform((v) =>
    Array.from(
      new Set(
        (v ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => s.slice(0, 30)),
      ),
    ).slice(0, 12),
  );

/** A link field: the normalizer's URL, null when empty, or its message as the field error. */
const linkField = (normalize: (raw: string | undefined) => string | null | Error) =>
  z
    .string()
    .max(500, "Maximálne 500 znakov.")
    .optional()
    .transform((v, ctx) => {
      const out = normalize(v);
      if (out instanceof Error) {
        ctx.addIssue({ code: "custom", message: out.message });
        return z.NEVER;
      }
      return out;
    });

export const profileSchema = z.object({
  fullName: requiredText(2, 80, "Meno"),
  bio: optionalText(400),
  skills: skillsField,
  linkedinUrl: linkField(normalizeLinkedin),
  githubUrl: linkField(normalizeGithub),
  websiteUrl: linkField(normalizeWebsite),
});
