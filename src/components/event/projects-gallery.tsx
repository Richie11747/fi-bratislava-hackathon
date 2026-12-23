"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FilterChip } from "@/components/event/filter-chip";
import { Arrow } from "@/components/features/hackathon-bits";
import type { EventProject } from "@/lib/db/queries/event";
import { filterProjects, fold, techStackCounts } from "@/lib/hackathon/event-filters";
import { AiSummary } from "@/components/features/ai-summary";
import { cn } from "@/lib/utils";

const LINK =
  "border-input hover:bg-foreground hover:text-background inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors";

/** Project gallery with search, category and technology filters and expandable descriptions. */
export function ProjectsGallery({
  base,
  projects,
  categories,
  rankOf,
}: {
  /** Address of the event hub, e.g. /hackathons/x/event */
  base: string;
  projects: EventProject[];
  categories: { id: string; name: string }[];
  /** submissionId → live/official rank, when scores are public */
  rankOf: Record<string, number>;
}) {
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [tech, setTech] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [showAllTech, setShowAllTech] = useState(false);

  const techs = useMemo(() => techStackCounts(projects), [projects]);
  const shown = useMemo(() => {
    const list = filterProjects(projects, { q, categoryId, tech });
    return [...list].sort((a, b) => (rankOf[a.submissionId] ?? Infinity) - (rankOf[b.submissionId] ?? Infinity));
  }, [projects, q, categoryId, tech, rankOf]);
  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const dirty = q !== "" || categoryId !== null || tech !== null;

  return (
    <div className="flex flex-col gap-8">
      <div role="search" aria-label="Filtrovať projekty" className="flex flex-col gap-5 border-t border-border pt-5">
        <label className="flex flex-col gap-1.5">
          <span className="type-label text-muted-foreground">Hľadať</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Názov, popis, tím alebo technológia"
            className="h-12 w-full rounded-sm border border-input bg-card px-4 text-base outline-none focus-visible:border-foreground"
          />
        </label>
        {categories.length > 1 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kategória">
            <span className="mr-1 type-label text-muted-foreground">Kategória</span>
            {[{ id: null, name: "Všetky" }, ...categories].map((c) => (
              <FilterChip key={c.id ?? "all"} pressed={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
                {c.name}
              </FilterChip>
            ))}
          </div>
        )}
        {techs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Technológia">
            <span className="mr-1 type-label text-muted-foreground">Tech</span>
            {(showAllTech ? techs : techs.slice(0, 10)).map((t) => {
              const on = tech !== null && fold(tech) === fold(t.tech);
              return (
                <button
                  key={t.tech}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTech(on ? null : t.tech)}
                  className={cn(
                    "border px-2 py-1 text-xs tabular-nums transition-colors",
                    on
                      ? "border-foreground bg-foreground text-background"
                      : "border-input bg-muted hover:border-foreground",
                  )}
                >
                  {t.tech} <span className="opacity-60">{t.count}</span>
                </button>
              );
            })}
            {techs.length > 10 && (
              <button
                type="button"
                onClick={() => setShowAllTech((v) => !v)}
                className="ml-1 text-xs font-semibold underline"
              >
                {showAllTech ? "menej" : `+ ${techs.length - 10} ďalších`}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {shown.length} z {projects.length} projektov
        </p>
        {dirty && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              setCategoryId(null);
              setTech(null);
            }}
            className="text-sm font-semibold underline underline-offset-4 hover:no-underline"
          >
            Zrušiť filtre
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-input p-8">
          <p className="type-display text-2xl">Nič také tu nie je.</p>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {shown.map((p) => {
            const isOpen = open.has(p.submissionId);
            const rank = rankOf[p.submissionId];
            return (
              <li key={p.submissionId} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {p.categoryName ?? "Bez kategórie"} ·{" "}
                      <Link
                        href={`${base}/teams/${p.teamId}`}
                        className="font-semibold text-foreground hover:underline"
                      >
                        {p.teamName}
                      </Link>
                    </p>
                    <h3 className="type-display text-2xl leading-tight">{p.title}</h3>
                  </div>
                  {rank !== undefined && (
                    <span
                      className={cn(
                        "shrink-0 px-2 py-1 type-display text-xl tabular-nums",
                        rank === 1 ? "bg-spark text-ink" : "border border-input",
                      )}
                    >
                      <span className="sr-only">Poradie </span>
                      {rank}.
                    </span>
                  )}
                </div>
                {p.summary && <p className="leading-relaxed">{p.summary}</p>}
                {p.aiSummary && <AiSummary text={p.aiSummary} compact />}
                {p.description && (
                  <div>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`desc-${p.submissionId}`}
                      onClick={() => toggle(p.submissionId)}
                      className="text-sm font-semibold underline underline-offset-4"
                    >
                      {isOpen ? "Skryť popis" : "Celý popis"}
                    </button>
                    <p
                      id={`desc-${p.submissionId}`}
                      hidden={!isOpen}
                      className="mt-3 animate-rise leading-relaxed whitespace-pre-line text-muted-foreground"
                    >
                      {p.description}
                    </p>
                  </div>
                )}
                {p.techStack.length > 0 && (
                  <ul aria-label="Technológie" className="flex flex-wrap gap-1.5">
                    {p.techStack.map((t) => (
                      <li key={t}>
                        <button
                          type="button"
                          onClick={() => setTech(t)}
                          className="rounded-full bg-secondary px-2.5 py-0.5 text-xs tabular-nums transition-colors hover:bg-foreground hover:text-background"
                          aria-label={`Filtrovať projekty s ${t}`}
                        >
                          {t}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  {p.demoUrl && (
                    <a href={p.demoUrl} target="_blank" rel="noreferrer" className={LINK}>
                      Demo <Arrow className="size-3.5" />
                    </a>
                  )}
                  {p.repoUrl && (
                    <a href={p.repoUrl} target="_blank" rel="noreferrer" className={LINK}>
                      Kód <Arrow className="size-3.5" />
                    </a>
                  )}
                  {p.videoUrl && (
                    <a href={p.videoUrl} target="_blank" rel="noreferrer" className={LINK}>
                      Video <Arrow className="size-3.5" />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
