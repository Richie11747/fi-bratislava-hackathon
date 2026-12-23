import type { UserRole } from "@/lib/db/schema";

/**
 * Global roles. A higher rank includes the permissions of lower ranks
 * (an organizer can do everything a judge can, and so on).
 */
const ROLE_RANK: Record<UserRole, number> = {
  participant: 0,
  mentor: 1,
  judge: 2,
  organizer: 3,
  admin: 4,
};

export const ROLE_LABEL: Record<UserRole, string> = {
  participant: "Účastník",
  mentor: "Mentor",
  judge: "Porotca",
  organizer: "Organizátor",
  admin: "Admin",
};

export function hasRole(userRole: UserRole | null | undefined, required: UserRole): boolean {
  if (!userRole) return false;
  return ROLE_RANK[userRole] >= ROLE_RANK[required];
}

/**
 * Who may set whose role: never your own (no locking yourself out), only someone below you, and never above
 * yourself. So an organizer manages participants, mentors and judges and can make a new organizer, but only an
 * admin can change another organizer or an admin. Returns the reason it is not allowed, or null.
 */
export function roleChangeProblem(
  actor: { id: string; role: UserRole | null | undefined },
  target: { id: string; role: UserRole },
  next: UserRole,
): string | null {
  if (!actor.role) return "Nemáš oprávnenie.";
  if (actor.id === target.id) return "Vlastnú rolu si zmeniť nemôžeš.";
  if (ROLE_RANK[target.role] >= ROLE_RANK[actor.role]) return "Tomuto účtu môže rolu zmeniť iba admin.";
  if (ROLE_RANK[next] > ROLE_RANK[actor.role]) return "Vyššiu rolu, než máš sám, nemôžeš prideliť.";
  return null;
}

/** Only allow same-origin relative paths as post-login redirect targets (prevents open redirects). */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/")) return fallback;
  // Resolved the way a browser does it: "/\t/evil.com" or "/\\evil.com" become another site there.
  const base = "http://same.origin";
  if (!URL.canParse(next, base)) return fallback;
  const url = new URL(next, base);
  if (url.origin !== base || url.pathname.startsWith("//")) return fallback;
  return url.pathname + url.search + url.hash;
}
