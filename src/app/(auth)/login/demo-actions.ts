"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isDemoMode } from "@/lib/env";
import { safeNextPath } from "@/lib/auth/roles";
import { findOrCreateDemoProfile, setDemoSession } from "@/lib/demo/auth";
import { DEMO_PERSONAS } from "@/lib/demo/seed";

const customSchema = z.object({
  email: z.string().trim().email(),
  name: z.string().trim().max(80).optional().default(""),
});

/** Demo mode only: sign in as a prepared persona or as a new participant (no e-mail is sent). */
export async function demoSignIn(formData: FormData) {
  if (!isDemoMode()) redirect("/login?error=config");
  const next = safeNextPath(formData.get("next")?.toString());

  const personaId = formData.get("personaId")?.toString();
  if (personaId) {
    if (!DEMO_PERSONAS.some((p) => p.id === personaId)) redirect("/login?error=demo");
    await setDemoSession(personaId);
    redirect(next);
  }

  const parsed = customSchema.safeParse({ email: formData.get("email"), name: formData.get("name") ?? undefined });
  if (!parsed.success) redirect("/login?error=demo");
  const profileId = await findOrCreateDemoProfile(parsed.data.email, parsed.data.name);
  await setDemoSession(profileId);
  if (!parsed.data.name) redirect(`/profile?welcome=1&next=${encodeURIComponent(next)}`);
  redirect(next);
}
