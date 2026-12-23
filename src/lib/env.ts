import { z } from "zod";

/**
 * Typed access to environment variables.
 * Public vars (NEXT_PUBLIC_*) must be referenced literally so Next.js can inline them in the browser bundle.
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
});

/** An empty line like `RESEND_API_KEY=` in .env.local means "not set", not an invalid value. */
const optionalVar = z.preprocess((v) => (v === "" ? undefined : v), z.string().min(1).optional());

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  DATABASE_URL: z.string().min(1),
  RESEND_API_KEY: optionalVar,
  EMAIL_FROM: optionalVar,
});

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * Server-only. Without DATABASE_URL the app runs on a local demo database with demo sign-in
 * (lib/demo), so it can be clicked through before Supabase exists. DEMO_MODE=0 turns that off.
 * A production server needs an explicit DEMO_MODE=1: demo sign-in has no passwords, so a forgotten
 * DATABASE_URL must end in an error, not in a public site where anyone can become the organizer.
 */
export function isDemoMode(env: Record<string, string | undefined> = process.env): boolean {
  if (env.DATABASE_URL || env.DEMO_MODE === "0") return false;
  return env.DEMO_MODE === "1" || env.NODE_ENV !== "production" || env.NEXT_PHASE === "phase-production-build";
}

/** Server-only. The presenter's guide for live demos (`npm run demo`), never outside demo mode. */
export function isDemoGuide(): boolean {
  return isDemoMode() && process.env.DEMO_GUIDE === "1";
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL) || isDemoMode();
}

export function publicEnv() {
  return publicSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  });
}

/** Server-only. Throws with a clear message if something is missing. */
export function serverEnv() {
  if (typeof window !== "undefined") throw new Error("serverEnv() called in the browser");
  return serverSchema.parse(process.env);
}
