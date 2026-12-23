import type { Metadata } from "next";
import { AiSummary } from "@/components/features/ai-summary";
import Link from "next/link";
import { EmptyState, SetupNotice } from "@/components/features/hackathon-bits";
import { HackathonRoom } from "@/components/layout/hackathon-room";
import { SiteShell } from "@/components/layout/site-shell";
import { Badge } from "@/components/ui/badge";
import { listPublicProjects } from "@/lib/db/queries/results";
import { isDatabaseConfigured } from "@/lib/env";
import { loadPublicHackathon } from "@/lib/hackathon/page-context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Projekty" };

const LINKS = [
  ["demoUrl", "Demo"],
  ["repoUrl", "Repozitár"],
  ["videoUrl", "Video"],
] as const;

/** Public gallery of every submitted project, shown once results are published. */
export default async function ProjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ kategoria?: string }>;
}) {
  if (!isDatabaseConfigured())
    return (
      <SiteShell>
        <SetupNotice />
      </SiteShell>
    );
  const [{ slug }, { kategoria }] = await Promise.all([params, searchParams]);
  const { h, user } = await loadPublicHackathon(slug);
  const projects = await listPublicProjects(h.id);

  const categories = projects
    ? [...new Map(projects.filter((p) => p.categoryId).map((p) => [p.categoryId!, p.categoryName!])).entries()]
    : [];
  const shown = projects?.filter((p) => !kategoria || p.categoryId === kategoria) ?? [];
  const base = `/hackathons/${h.slug}/projects`;

  return (
    <HackathonRoom h={h} user={user} current="projects">
      <div className="flex flex-col gap-8">
        <header className="flex flex-col gap-3">
          <span className="type-label text-muted-foreground">Projekty · {h.title}</span>
          <h1 className="type-display text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.95]">Čo tímy postavili.</h1>
          {projects && (
            <p className="text-lg text-muted-foreground">
              {projects.length}{" "}
              {projects.length === 1
                ? "odovzdaný projekt"
                : projects.length < 5
                  ? "odovzdané projekty"
                  : "odovzdaných projektov"}
            </p>
          )}
        </header>

        {!projects ? (
          <EmptyState title="Galéria sa otvorí po vyhlásení výsledkov.">
            <p>Dovtedy projekty vidí iba porota, aby mali všetky tímy rovnaké podmienky.</p>
          </EmptyState>
        ) : (
          <>
            {categories.length > 1 && (
              <nav aria-label="Filter podľa kategórie" className="flex flex-wrap gap-2">
                {[[null, "Všetky"] as const, ...categories].map(([id, name]) => {
                  const active = (kategoria ?? null) === id;
                  return (
                    <Link
                      key={id ?? "all"}
                      href={id ? `${base}?kategoria=${id}` : base}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "rounded-full border border-input px-3 py-1.5 text-sm font-semibold transition-colors",
                        active ? "bg-foreground text-background" : "hover:bg-muted",
                      )}
                    >
                      {name}
                    </Link>
                  );
                })}
              </nav>
            )}

            {shown.length === 0 ? (
              <EmptyState title="V tejto kategórii nie je žiadny odovzdaný projekt." />
            ) : (
              <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {shown.map((p) => (
                  <li key={p.submissionId} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
                    <div className="flex flex-wrap items-center gap-2">
                      {p.rank !== null && p.rank <= 3 && <Badge>{p.rank}. miesto</Badge>}
                      {p.categoryName && <Badge variant="muted">{p.categoryName}</Badge>}
                    </div>
                    <h2 className="type-display text-2xl leading-tight">{p.title}</h2>
                    <p className="text-sm font-semibold text-muted-foreground">Tím {p.teamName}</p>
                    {p.summary && <p className="text-[15px] leading-normal">{p.summary}</p>}
                    {p.aiSummary && <AiSummary text={p.aiSummary} compact />}
                    {p.techStack.length > 0 && (
                      <p className="text-xs text-muted-foreground tabular-nums">{p.techStack.join(" · ")}</p>
                    )}
                    <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2">
                      {LINKS.map(([key, label]) =>
                        p[key] ? (
                          <a
                            key={key}
                            href={p[key]!}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="link-underline text-sm font-semibold"
                          >
                            {label} ↗<span className="sr-only"> projektu {p.title} (otvorí sa v novom okne)</span>
                          </a>
                        ) : null,
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </HackathonRoom>
  );
}
