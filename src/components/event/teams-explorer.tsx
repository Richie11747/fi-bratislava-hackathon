"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { MemberSquares, ProjectStateTag } from "@/components/event/event-bits";
import { FilterChip } from "@/components/event/filter-chip";
import { Switch } from "@/components/ui/switch";
import type { EventTeam } from "@/lib/db/queries/event";
import {
  DEFAULT_TEAM_FILTERS,
  filterTeams,
  teamFiltersFromParams,
  teamFiltersToParams,
  type TeamFilters,
} from "@/lib/hackathon/event-filters";

const PROJECT_OPTIONS = [
  ["all", "Všetky"],
  ["submitted", "Odovzdané"],
  ["draft", "Rozpracované"],
  ["none", "Bez projektu"],
] as const;

const SORTS = [
  ["new", "Najnovšie"],
  ["name", "Podľa názvu"],
  ["size", "Najväčšie"],
] as const;

function plural(n: number) {
  return n === 1 ? "tím" : n >= 2 && n <= 4 ? "tímy" : "tímov";
}

/**
 * Searchable, filterable list of every team of the event. Filters live in the URL
 * (?q=&cat=&looking=1&project=&sort=), so a filtered view can be shared as a link.
 */
export function TeamsExplorer({
  base,
  teams,
  categories,
  maxTeamSize,
  joinHref,
  projectsPublic,
}: {
  /** Address of the event hub, e.g. /hackathons/x/event */
  base: string;
  teams: EventTeam[];
  categories: { id: string; name: string }[];
  maxTeamSize: number;
  joinHref: string;
  /** Project titles stay hidden until the deadline (no copying ideas mid-event). */
  projectsPublic: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [filters, setFilters] = useState<TeamFilters>(() => teamFiltersFromParams(params));
  const [, startTransition] = useTransition();

  // keep the URL in sync (replace, so the back button leaves the page instead of undoing filters)
  useEffect(() => {
    const qs = teamFiltersToParams(filters).toString();
    if (qs === params.toString()) return;
    const id = window.setTimeout(
      () => startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })),
      250,
    );
    return () => window.clearTimeout(id);
  }, [filters, params, pathname, router]);

  const shown = useMemo(() => filterTeams(teams, filters), [teams, filters]);
  const set = (patch: Partial<TeamFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const toggleCategory = (id: string) =>
    set({
      categoryIds: filters.categoryIds.includes(id)
        ? filters.categoryIds.filter((c) => c !== id)
        : [...filters.categoryIds, id],
    });
  const dirty = teamFiltersToParams({ ...filters, sort: "new" }).toString() !== "";
  const lookingCount = teams.filter((t) => t.lookingForMembers).length;

  return (
    <div className="flex flex-col gap-8">
      <div role="search" aria-label="Filtrovať tímy" className="flex flex-col gap-5 border-t border-border pt-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end">
          <label className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="type-label text-muted-foreground">Hľadať</span>
            <input
              type="search"
              value={filters.q}
              onChange={(e) => set({ q: e.target.value })}
              placeholder="Názov tímu, nápad, meno alebo skill (napr. React)"
              className="h-12 w-full rounded-sm border border-input bg-card px-4 text-base outline-none focus-visible:border-foreground"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="type-label text-muted-foreground">Zoradiť</span>
            <select
              value={filters.sort}
              onChange={(e) => set({ sort: e.target.value as TeamFilters["sort"] })}
              className="h-12 rounded-sm border border-input bg-card px-3 text-base outline-none focus-visible:border-foreground"
            >
              {SORTS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>

        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kategórie">
            <span className="mr-1 type-label text-muted-foreground">Kategória</span>
            {categories.map((c) => {
              const on = filters.categoryIds.includes(c.id);
              return (
                <FilterChip key={c.id} pressed={on} onClick={() => toggleCategory(c.id)}>
                  {on && <span aria-hidden>✓ </span>}
                  {c.name}
                </FilterChip>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Stav projektu">
            <span className="mr-1 type-label text-muted-foreground">Projekt</span>
            {PROJECT_OPTIONS.map(([v, l]) => (
              <FilterChip
                key={v}
                tone="ink"
                className="py-1 text-xs"
                pressed={filters.project === v}
                onClick={() => set({ project: v })}
              >
                {l}
              </FilterChip>
            ))}
          </div>
          <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
            <Switch checked={filters.lookingOnly} onCheckedChange={(v) => set({ lookingOnly: v })} />
            Len tímy, ktoré hľadajú ľudí ({lookingCount})
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {shown.length === teams.length
            ? `${teams.length} ${plural(teams.length)}`
            : `${shown.length} z ${teams.length} tímov`}
        </p>
        {dirty && (
          <button
            type="button"
            onClick={() => setFilters({ ...DEFAULT_TEAM_FILTERS, sort: filters.sort })}
            className="text-sm font-semibold underline underline-offset-4 hover:no-underline"
          >
            Zrušiť filtre
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-input p-8">
          <p className="type-display text-2xl">Žiadny tím nesedí na filter.</p>
          <p className="text-muted-foreground">Skús iné slovo alebo zruš niektorý filter.</p>
        </div>
      ) : (
        <ul className="grid gap-x-8 md:grid-cols-2">
          {shown.map((t) => {
            const free = Math.max(0, maxTeamSize - t.members.length);
            const skills = [...new Set(t.members.flatMap((m) => m.skills))].slice(0, 6);
            return (
              <li
                key={t.id}
                className="group relative flex flex-col gap-3 border-b border-border py-6 transition-colors hover:bg-muted/50 md:px-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <ProjectStateTag state={t.project} />
                  {t.lookingForMembers && free > 0 ? (
                    <span className="rounded-full bg-ember px-2 py-1 text-xs font-semibold text-ink tabular-nums">
                      Hľadajú ľudí
                    </span>
                  ) : free === 0 ? (
                    <span className="rounded-full border border-input px-2 py-1 text-xs font-semibold text-muted-foreground tabular-nums">
                      PLNÝ
                    </span>
                  ) : null}
                  {t.categoryName && (
                    <span className="text-xs text-muted-foreground tabular-nums">{t.categoryName}</span>
                  )}
                </div>
                <h3 className="type-display text-2xl leading-tight">
                  {/* the whole card is clickable through the stretched link */}
                  <Link href={`${base}/teams/${t.id}`} className="group-hover:underline after:absolute after:inset-0">
                    {t.name}
                  </Link>
                </h3>
                {t.description && <p className="line-clamp-2 leading-relaxed text-muted-foreground">{t.description}</p>}
                {projectsPublic && t.projectTitle && t.project === "submitted" && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">Projekt: </span>
                    <span className="font-semibold">{t.projectTitle}</span>
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <MemberSquares members={t.members} free={t.lookingForMembers ? free : 0} />
                  {skills.length > 0 && (
                    <ul aria-label="Skills tímu" className="flex flex-wrap gap-1.5">
                      {skills.map((s) => (
                        <li key={s} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs tabular-nums">
                          {s}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {lookingCount > 0 && (
        <p className="text-muted-foreground">
          Chceš sa pridať k tímu?{" "}
          <Link href={joinHref} className="font-semibold text-foreground underline underline-offset-4">
            Požiadaj o vstup v sekcii Tímy hackathonu
          </Link>
          .
        </p>
      )}
    </div>
  );
}
