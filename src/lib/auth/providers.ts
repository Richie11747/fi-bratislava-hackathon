import "server-only";
import { isDemoMode, isSupabaseConfigured, publicEnv } from "@/lib/env";

export const OAUTH_PROVIDERS = ["github", "google"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

/** Which of our providers the project has switched on, from the public answer of /auth/v1/settings. */
export function readProviders(settings: unknown): OAuthProvider[] {
  const external = (settings as { external?: Record<string, unknown> } | null)?.external;
  return OAUTH_PROVIDERS.filter((p) => external?.[p] === true);
}

/**
 * GitHub and Google are switched on in the Supabase dashboard. A button for one that is off would end on a raw
 * error page, so it is offered only when it works. If Supabase does not answer, e-mail sign-in is still there.
 */
export async function enabledProviders(): Promise<OAuthProvider[]> {
  if (isDemoMode() || !isSupabaseConfigured()) return [];
  const env = publicEnv();
  try {
    const res = await fetch(new URL("/auth/v1/settings", env.NEXT_PUBLIC_SUPABASE_URL), {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    return res.ok ? readProviders(await res.json()) : [];
  } catch (err) {
    console.error("[auth] nastavenia prihlásenia sa nenačítali", err);
    return [];
  }
}
