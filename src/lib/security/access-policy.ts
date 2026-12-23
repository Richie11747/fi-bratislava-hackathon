/**
 * Who may open which address: the single source the security tests check the whole app against
 * (src/lib/security/guards.test.ts statically, e2e/11-security.spec.ts on a running server).
 *
 * New page or API route? The tests find it on their own and fail until it matches a rule here.
 * Protected areas use `**`, so anything new inside them is protected (and tested) automatically.
 * Public addresses are listed one by one: nothing becomes public by accident.
 * Plain data, no imports: the app, Vitest and Playwright all read it.
 */

/**
 * public: anyone; user: signed in; judge / organizer: that role or higher; host: organizers, and the host of that
 * hackathon (which one, lib/auth/hackathon-access.ts decides); secret: needs a server secret, nobody from a browser.
 */
export type Access = "public" | "user" | "judge" | "host" | "organizer" | "secret";

export type AccessRule = {
  /** URL without route groups. `*` = one segment, `**` = the rest (or nothing). `[id]` matches only `[id]`. */
  pattern: string;
  access: Access;
  /** Why, when it isn't obvious. */
  note?: string;
};

/** First matching rule wins: put the specific ones above the broad ones. */
export const ACCESS_RULES: AccessRule[] = [
  // ---- protected areas: everything inside is covered automatically ----
  { pattern: "/admin", access: "host", note: "Hostiteľ vidí iba svoje hackathony." },
  { pattern: "/admin/hackathons/[id]/**", access: "host" },
  { pattern: "/admin/**", access: "organizer" },
  { pattern: "/judge/**", access: "judge" },
  { pattern: "/dashboard/**", access: "user" },
  { pattern: "/profile/**", access: "user" },
  { pattern: "/join/**", access: "user" },
  { pattern: "/hackathons/[slug]/lobby", access: "user" },
  { pattern: "/hackathons/[slug]/submit", access: "user" },
  { pattern: "/hackathons/[slug]/team", access: "user" },
  { pattern: "/api/demo-deck", access: "user", note: "Iba v demo režime; mimo neho 404." },
  { pattern: "/api/cron/**", access: "secret", note: "Vercel Cron posiela Authorization: Bearer $CRON_SECRET." },

  // ---- public, one by one ----
  { pattern: "/", access: "public" },
  { pattern: "/login", access: "public" },
  { pattern: "/ako-to-funguje", access: "public" },
  { pattern: "/faq", access: "public" },
  { pattern: "/kontakt", access: "public" },
  { pattern: "/porota", access: "public" },
  { pattern: "/cookies", access: "public" },
  { pattern: "/kodex-spravania", access: "public" },
  { pattern: "/ochrana-udajov", access: "public" },
  { pattern: "/podmienky-pouzivania", access: "public" },
  { pattern: "/sutazne-podmienky", access: "public" },
  { pattern: "/ucet-zmazany", access: "public" },
  { pattern: "/design", access: "public", note: "Ukážka komponentov bez dát; robots.txt ju skrýva." },
  { pattern: "/hackathons/[slug]", access: "public" },
  { pattern: "/hackathons/[slug]/teams", access: "public", note: "Tímy hľadajúce členov, bez kontaktov." },
  { pattern: "/hackathons/[slug]/projects", access: "public", note: "Galéria je zatvorená do zverejnenia výsledkov." },
  { pattern: "/hackathons/[slug]/results", access: "public" },
  { pattern: "/hackathons/[slug]/event", access: "public" },
  { pattern: "/hackathons/[slug]/event/teams", access: "public" },
  { pattern: "/hackathons/[slug]/event/teams/[id]", access: "public" },
  { pattern: "/hackathons/[slug]/event/leaderboard", access: "public" },
  { pattern: "/hackathons/[slug]/event/projects", access: "public" },
  { pattern: "/hackathons/[slug]/event/program", access: "public" },
  { pattern: "/hackathons/[slug]/event/present", access: "public" },
  { pattern: "/event/[[...path]]", access: "public", note: "Presmeruje na aktuálny hlavný event." },
  { pattern: "/certifikat/[id]", access: "public", note: "Zdieľateľný odkaz; id je náhodné UUID." },
  { pattern: "/api/health", access: "public", note: "Iba ok/mode/db/latency." },
  { pattern: "/auth/callback", access: "public", note: "Návrat z prihlásenia cez GitHub, Google a odkaz od Supabase." },
  {
    pattern: "/auth/confirm",
    access: "public",
    note: "Tlačidlo z prihlasovacieho e-mailu; bez jednorazového tokenu presmeruje preč.",
  },
  { pattern: "/auth/signout", access: "public", note: "Iba POST, odhlási volajúceho." },
];

/**
 * Functions that check who is calling. A protected page, API route or server action must call one of these,
 * directly or through helpers (the static test follows calls across files, so new helpers need no entry here).
 */
export const GUARD_FUNCTIONS = ["requireUser", "requireRole", "getSessionUser", "isDemoGuide"];

/**
 * Server actions anyone may call without signing in. Every other exported function in a "use server" file must
 * reach a guard: an action is a public endpoint even when no button shows it.
 */
export const PUBLIC_ACTIONS: Record<string, string> = {
  sendMagicLink: "Prihlásenie e-mailom; limit na IP aj e-mail a Turnstile.",
  verifyEmailCode: "Prihlásenie kódom z e-mailu; limit pokusov na e-mail aj IP.",
  confirmEmailLink: "Prihlásenie odkazom z e-mailu; treba jednorazový token.",
  signInWithProvider: "Prihlásenie cez Google/GitHub; iba presmeruje na Supabase.",
  demoSignIn: "Iba v demo režime (isDemoMode), na ostrom webe presmeruje preč.",
};

/** Environment variables that must never reach the browser: only server-only code may read them. */
export const SERVER_SECRETS = [
  "DATABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "RESEND_API_KEY",
  "CRON_SECRET",
  "ANTHROPIC_API_KEY",
  "TURNSTILE_SECRET_KEY",
  "SENTRY_AUTH_TOKEN",
];

/**
 * Risky code patterns, allowed only in the files listed with a reason (path relative to the repo, forward slashes).
 * Example: { "src/components/x.tsx": "Statický text z našej konštanty, nie od používateľa." }
 */
export const RISKY_PATTERNS: { name: string; regex: RegExp; allowed: Record<string, string> }[] = [
  { name: "dangerouslySetInnerHTML", regex: /dangerouslySetInnerHTML/, allowed: {} },
  { name: "sql.raw (SQL bez parametrov)", regex: /\bsql\.raw\(/, allowed: {} },
  { name: "eval / new Function", regex: /\beval\(|new Function\(/, allowed: {} },
  { name: 'target="_blank" bez rel', regex: /target="_blank"(?![^>]*\brel=)/, allowed: {} },
];

// ---- helpers shared by the tests ----

/** Who is asking: nobody, a signed-in person by role, or a host (a participant assigned to one hackathon). */
export type Caller = "anonymous" | "participant" | "judge" | "host" | "organizer";
const ALLOWED: Record<Caller, Access[]> = {
  anonymous: ["public"],
  participant: ["public", "user"],
  judge: ["public", "user", "judge"],
  host: ["public", "user", "host"],
  organizer: ["public", "user", "judge", "host", "organizer"],
};

export function matches(pattern: string, url: string): boolean {
  const p = pattern.split("/").filter(Boolean);
  const u = url.split("/").filter(Boolean);
  for (let i = 0; i < p.length; i++) {
    if (p[i] === "**") return true;
    if (i >= u.length || (p[i] !== "*" && p[i] !== u[i])) return false;
  }
  return p.length === u.length;
}

export function ruleFor(url: string): AccessRule | undefined {
  return ACCESS_RULES.find((r) => matches(r.pattern, url));
}

export function mayAccess(access: Access, caller: Caller): boolean {
  return ALLOWED[caller].includes(access);
}
