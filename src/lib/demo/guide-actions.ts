"use server";

import { redirect } from "next/navigation";
import type { PGlite } from "@electric-sql/pglite";
import { db } from "@/lib/db";
import { isDemoGuide } from "@/lib/env";
import { clearDemoSession, setDemoSession } from "@/lib/demo/auth";
import { resetSql } from "@/lib/demo/db";
import { GUIDE_STEPS } from "@/lib/demo/guide";

/** Signs in as the step's persona (or signs out) and opens its screen. */
export async function openGuideStep(index: number) {
  if (!isDemoGuide()) redirect("/");
  const step = GUIDE_STEPS[index];
  if (!step) redirect("/");
  if (step.persona) await setDemoSession(step.persona.id);
  else await clearDemoSession();
  redirect(step.path);
}

/** Back to the first step with fresh demo data. */
export async function restartGuide() {
  if (!isDemoGuide()) redirect("/");
  const { $client } = db() as unknown as { $client: PGlite };
  await $client.exec(resetSql());
  await openGuideStep(0);
}
