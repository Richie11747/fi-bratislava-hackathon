import { z } from "zod";
import { userRole } from "@/lib/db/schema";
import { normalizeLinkedin } from "@/lib/profile-links";
import { optionalText, requiredText, uuid } from "./common";

export const setRoleSchema = z.object({ userId: uuid, role: z.enum(userRole.enumValues) });

export const PUBLIC_PERSON_KINDS = ["judge", "mentor"] as const;

const linkedin = z
  .string()
  .max(500)
  .optional()
  .transform((v, ctx) => {
    const out = normalizeLinkedin(v);
    if (out instanceof Error) {
      ctx.addIssue({ code: "custom", message: out.message });
      return z.NEVER;
    }
    return out;
  });

export const publicPersonSchema = z.object({
  kind: z.enum(PUBLIC_PERSON_KINDS),
  name: requiredText(2, 80, "Meno"),
  role: requiredText(2, 80, "Rola"),
  company: optionalText(80),
  linkedinUrl: linkedin,
});

export const updatePublicPersonSchema = publicPersonSchema.extend({ id: uuid });
export const publicPersonIdSchema = z.object({ id: uuid });
export const movePublicPersonSchema = publicPersonIdSchema.extend({ direction: z.enum(["up", "down"]) });
