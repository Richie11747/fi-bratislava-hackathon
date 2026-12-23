import { z } from "zod";

export const magicLinkSchema = z.object({
  email: z.string().trim().toLowerCase().email("Zadaj platný e-mail."),
  next: z.string().optional(),
});

/** The code from the sign-in e-mail. Supabase lets the project choose 6 to 10 digits; spaces from copying are fine. */
export const emailCodeSchema = magicLinkSchema.extend({
  code: z
    .string()
    .transform((v) => v.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{6,10}$/, "Opíš celý kód z e-mailu.")),
});

export const confirmLinkSchema = z.object({
  token_hash: z.string().min(16).max(256),
  next: z.string().optional(),
});

export const oauthProviderSchema = z.enum(["github", "google"]);
