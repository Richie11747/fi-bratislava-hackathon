import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyNote } from "@/components/event/empty-note";
import { MemberSquares, ProjectStateTag, ScoreBar } from "@/components/event/event-bits";
import { ShareButton } from "@/components/event/share-button";
import { Arrow, initials } from "@/components/features/hackathon-bits";
import { ProfileLinks } from "@/components/features/profile-links";
import { getEventTeam, getLiveLeaderboard } from "@/lib/db/queries/event";
import { formatScore } from "@/lib/format";
import { eventPath } from "@/lib/hackathon/event-path";
import { loadPublicHackathon } from "@/lib/hackathon/page-context";
import { projectsArePublic, scoresArePublic } from "@/lib/hackathon/phases";
import { formatWeekdayTime } from "@/lib/time";
import { isUuid } from "@/lib/utils";

type Props = { params: Promise<{ slug: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, id } = await params;
  const { h } = await loadPublicHackathon(slug);
  const t = isUuid(id) ? await getEventTeam(h.id, id) : null;
  return { title: t ? t.name : "Tím" };
}

const LINK =
  "inline-flex items-center gap-2 rounded-full border border-input px-4 py-2 text-sm font-semibold hover:bg-foreground hover:text-background transition-colors";

export default async function EventTeamPage({ params }: Props) {
  const { slug, id } = await params;
  const { h } = await loadPublicHackathon(slug);
  if (!isUuid(id)) notFound();
  const team = await getEventTeam(h.id, id);
  if (!team) notFound();

  const s = team.submission;
  const showLinks = projectsArePublic(h);
  const board = scoresArePublic(h) ? await getLiveLeaderboard(h.id) : null;
  const row = board?.rows.find((r) => r.teamId === team.id) ?? null;
  const free = Math.max(0, h.maxTeamSize - team.members.length);
  const project = s?.submittedAt ? "submitted" : s ? "draft" : "none";

  return (
    <div className="flex flex-col gap-12">
      <Link
        href={eventPath(h.slug, "/teams")}
        className="w-fit text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        ← Všetky tímy
      </Link>

      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <ProjectStateTag state={project} />
          {team.lookingForMembers && free > 0 && (
            <span className="rounded-full bg-ember px-2 py-1 text-xs font-semibold text-ink tabular-nums">
              Hľadajú ľudí · {free} {free === 1 ? "miesto" : free < 5 ? "miesta" : "miest"}
            </span>
          )}
          {team.categoryName && <span className="text-xs text-muted-foreground tabular-nums">{team.categoryName}</span>}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="type-display text-[clamp(2.5rem,6vw,4rem)] leading-[0.95]">{team.name}</h1>
          <ShareButton title={`${team.name} · ${h.title}`} />
        </div>
        {team.description && (
          <p className="max-w-3xl text-xl leading-normal text-muted-foreground">{team.description}</p>
        )}
      </header>

      {row && board && (
        <section
          aria-labelledby="score-title"
          className="dark grid gap-6 rounded-2xl bg-panel p-6 text-foreground md:grid-cols-[auto_minmax(0,1fr)] md:gap-12 md:p-8"
        >
          <div className="flex flex-col gap-1">
            <p className="type-label text-panel-muted" id="score-title">
              {h.status === "finished" ? "Umiestnenie" : "Priebežne"}
            </p>
            <p className="type-display text-6xl leading-none tabular-nums">
              {row.judgeCount > 0 ? `${row.rank}.` : "–"}
            </p>
            <p className="text-xs text-panel-muted tabular-nums">
              z {board.rows.length} · porota {row.judgeCount}/{row.judgesExpected || "?"}
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">Spolu / 100</span>
              <span className="type-display text-4xl tabular-nums">{formatScore(row.total)}</span>
            </p>
            <ul className="flex flex-col gap-3">
              {board.criteria.map((c) => {
                const v = row.byCriterion[c.id] ?? 0;
                return (
                  <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-sm">
                    <span>
                      {c.name} <span className="text-xs text-panel-muted tabular-nums">· váha {c.weight}</span>
                    </span>
                    <span className="tabular-nums">
                      {row.judgeCount > 0 ? formatScore(v) : "–"} / {c.maxScore}
                    </span>
                    <ScoreBar value={(v / c.maxScore) * 100} className="col-span-2 bg-panel-line [&>span]:bg-spark" />
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-labelledby="project-title" className="flex flex-col gap-5">
          <p className="type-label text-muted-foreground">Projekt</p>
          {!s ? (
            <EmptyNote id="project-title">Tím zatiaľ nezačal projekt.</EmptyNote>
          ) : !showLinks ? (
            <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-input p-6">
              <p id="project-title" className="type-display text-2xl">
                {s.submittedAt ? "Projekt je odovzdaný." : "Projekt sa práve stavia."}
              </p>
              <p className="text-muted-foreground">
                Názov, popis a odkazy sa zverejnia po uzávierke odovzdania, aby si nápady nikto neodkopíroval.
              </p>
              {s.submittedAt && <p className="text-xs tabular-nums">Odovzdané {formatWeekdayTime(s.submittedAt)}</p>}
            </div>
          ) : (
            <>
              <h2 id="project-title" className="type-display text-4xl leading-tight">
                {s.title}
              </h2>
              {s.summary && <p className="text-xl leading-normal">{s.summary}</p>}
              {s.description && (
                <details className="group border-y border-border py-3">
                  <summary className="cursor-pointer font-semibold select-none">
                    <span className="group-open:hidden">Zobraziť celý popis</span>
                    <span className="hidden group-open:inline">Skryť popis</span>
                  </summary>
                  <p className="mt-3 leading-relaxed whitespace-pre-line text-muted-foreground">{s.description}</p>
                </details>
              )}
              {s.techStack.length > 0 && (
                <ul aria-label="Technológie" className="flex flex-wrap gap-2">
                  {s.techStack.map((t) => (
                    <li key={t} className="rounded-full bg-secondary px-2.5 py-1 text-xs tabular-nums">
                      {t}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-3">
                {s.demoUrl && (
                  <a href={s.demoUrl} target="_blank" rel="noreferrer" className={LINK}>
                    Demo <Arrow className="size-4" />
                  </a>
                )}
                {s.repoUrl && (
                  <a href={s.repoUrl} target="_blank" rel="noreferrer" className={LINK}>
                    Repozitár <Arrow className="size-4" />
                  </a>
                )}
                {s.videoUrl && (
                  <a href={s.videoUrl} target="_blank" rel="noreferrer" className={LINK}>
                    Video <Arrow className="size-4" />
                  </a>
                )}
              </div>
            </>
          )}
        </section>

        <aside aria-labelledby="members-title" className="flex flex-col gap-5">
          <h2 id="members-title" className="type-label text-muted-foreground">
            Tím · {team.members.length}/{h.maxTeamSize}
          </h2>
          <ul className="flex flex-col border-t border-border">
            {team.members.map((m) => (
              <li key={m.userId} className="flex gap-4 border-b border-border py-4">
                <span
                  aria-hidden
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ember text-sm font-semibold text-ink"
                >
                  {initials(m.fullName)}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="font-semibold">
                    {m.fullName ?? "Bez mena"}
                    {m.role === "leader" && (
                      <span className="ml-2 text-xs text-muted-foreground tabular-nums">Líder</span>
                    )}
                  </p>
                  {m.bio && <p className="text-sm leading-snug text-muted-foreground">{m.bio}</p>}
                  {m.skills.length > 0 && <p className="text-xs tabular-nums">{m.skills.join(" · ")}</p>}
                  <ProfileLinks person={m} />
                </div>
              </li>
            ))}
          </ul>
          {team.lookingForMembers && free > 0 && (
            <div className="flex flex-col gap-3">
              <MemberSquares members={[]} free={free} />
              <Link href={`/hackathons/${h.slug}/teams`} className="w-fit font-semibold underline underline-offset-4">
                Chcem sa pridať k tomuto tímu
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
