/**
 * Pure filtering, sorting and calendar helpers for the public event hub (/event).
 * No DB, no React: the client explorers and the tests share them.
 */

type ProjectStateKey = "none" | "draft" | "submitted";

export type FilterableTeam = {
  id: string;
  name: string;
  description: string | null;
  lookingForMembers: boolean;
  categoryId: string | null;
  project: ProjectStateKey;
  members: { fullName: string | null; skills: string[] }[];
};

type TeamSort = "new" | "name" | "size";

export type TeamFilters = {
  q: string;
  categoryIds: string[];
  lookingOnly: boolean;
  project: ProjectStateKey | "all";
  sort: TeamSort;
};

export const DEFAULT_TEAM_FILTERS: TeamFilters = {
  q: "",
  categoryIds: [],
  lookingOnly: false,
  project: "all",
  sort: "new",
};

/** Lowercase without diacritics, so "zdravie" finds "Zdravie" and "kosice" finds "Košice". */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function matchesQuery(haystack: (string | null | undefined)[], q: string): boolean {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = fold(haystack.filter(Boolean).join(" "));
  return words.every((w) => text.includes(w));
}

/** Teams in the input order are treated as oldest first ("new" sort reverses them). */
export function filterTeams<T extends FilterableTeam>(teams: T[], f: TeamFilters): T[] {
  const shown = teams.filter(
    (t) =>
      (f.categoryIds.length === 0 || (t.categoryId !== null && f.categoryIds.includes(t.categoryId))) &&
      (!f.lookingOnly || t.lookingForMembers) &&
      (f.project === "all" || t.project === f.project) &&
      matchesQuery([t.name, t.description, ...t.members.flatMap((m) => [m.fullName, ...m.skills])], f.q),
  );
  if (f.sort === "name") return [...shown].sort((a, b) => a.name.localeCompare(b.name, "sk"));
  if (f.sort === "size") return [...shown].sort((a, b) => b.members.length - a.members.length);
  return [...shown].reverse();
}

/** Filters to URL search params (defaults are left out, so a clean URL means "no filter"). */
export function teamFiltersToParams(f: TeamFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.categoryIds.length) p.set("cat", f.categoryIds.join(","));
  if (f.lookingOnly) p.set("looking", "1");
  if (f.project !== "all") p.set("project", f.project);
  if (f.sort !== "new") p.set("sort", f.sort);
  return p;
}

export function teamFiltersFromParams(p: Pick<URLSearchParams, "get">): TeamFilters {
  const project = p.get("project");
  const sort = p.get("sort");
  return {
    q: p.get("q") ?? "",
    categoryIds: (p.get("cat") ?? "").split(",").filter(Boolean),
    lookingOnly: p.get("looking") === "1",
    project: project === "none" || project === "draft" || project === "submitted" ? project : "all",
    sort: sort === "name" || sort === "size" ? sort : "new",
  };
}

type FilterableProject = {
  title: string;
  summary: string | null;
  description: string | null;
  teamName: string;
  categoryId: string | null;
  techStack: string[];
};

export function filterProjects<T extends FilterableProject>(
  projects: T[],
  f: { q: string; categoryId: string | null; tech: string | null },
): T[] {
  return projects.filter(
    (p) =>
      (!f.categoryId || p.categoryId === f.categoryId) &&
      (!f.tech || p.techStack.some((t) => fold(t) === fold(f.tech!))) &&
      matchesQuery([p.title, p.summary, p.description, p.teamName, ...p.techStack], f.q),
  );
}

/** The most used technologies first, case-insensitively merged (first spelling wins). */
export function techStackCounts(projects: { techStack: string[] }[]): { tech: string; count: number }[] {
  const byKey = new Map<string, { tech: string; count: number }>();
  for (const p of projects)
    for (const t of new Set(p.techStack.map((x) => x.trim()).filter(Boolean))) {
      const k = fold(t);
      const e = byKey.get(k);
      if (e) e.count++;
      else byKey.set(k, { tech: t, count: 1 });
    }
  return [...byKey.values()].sort((a, b) => b.count - a.count || a.tech.localeCompare(b.tech, "sk"));
}

/** Sorts leaderboard rows by one criterion (desc) or by rank; rank stays the official one. */
export function sortBoardRows<T extends { rank: number; byCriterion: Record<string, number> }>(
  rows: T[],
  criterionId: string | null,
): T[] {
  if (!criterionId) return [...rows].sort((a, b) => a.rank - b.rank);
  return [...rows].sort(
    (a, b) => (b.byCriterion[criterionId] ?? 0) - (a.byCriterion[criterionId] ?? 0) || a.rank - b.rank,
  );
}

/* ------------------------------ calendar (.ics) ------------------------------ */

export type CalendarItem = {
  id: string;
  title: string;
  description?: string | null;
  startsAt: Date;
  endsAt?: Date | null;
  url?: string | null;
};

const icsDate = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");

/** RFC 5545 text escaping. */
function icsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

const octets = (s: string) => new TextEncoder().encode(s).length;

/** Lines longer than 75 octets are folded with CRLF + space. */
function fold75(line: string): string {
  const out: string[] = [];
  let rest = line;
  while (octets(rest) > 75) {
    let cut = 75;
    while (octets(rest.slice(0, cut)) > 75) cut--;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  out.push(rest);
  return out.join("\r\n ");
}

/** A calendar file with one VEVENT per item. Items without an end last one hour. */
export function buildIcs(calendarName: string, items: CalendarItem[], stamp = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FI Bratislava Hackathon//Event//SK",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsText(calendarName)}`,
  ];
  for (const it of items) {
    const end = it.endsAt ?? new Date(it.startsAt.getTime() + 3600_000);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${it.id}@fi-bratislava-hackathon`,
      `DTSTAMP:${icsDate(stamp)}`,
      `DTSTART:${icsDate(it.startsAt)}`,
      `DTEND:${icsDate(end)}`,
      `SUMMARY:${icsText(it.title)}`,
    );
    const desc = [it.description, it.url].filter(Boolean).join("\n");
    if (desc) lines.push(`DESCRIPTION:${icsText(desc)}`);
    if (it.url) lines.push(`URL:${it.url}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold75).join("\r\n") + "\r\n";
}

/** Agenda item end: its own end, else the next item's start, else one hour. */
export function agendaEnd(items: { startsAt: Date; endsAt: Date | null }[], i: number): Date {
  return items[i].endsAt ?? items[i + 1]?.startsAt ?? new Date(items[i].startsAt.getTime() + 3600_000);
}
