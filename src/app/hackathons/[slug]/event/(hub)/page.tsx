import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/event/auto-refresh";
import { EmptyNote } from "@/components/event/empty-note";
import { MemberSquares, PhaseTimeline, ProjectStateTag, Stat } from "@/components/event/event-bits";
import { DawnCountdown } from "@/components/features/dawn-countdown";
import { Arrow, SectionTitle } from "@/components/features/hackathon-bits";
import { getEventStats, getLiveLeaderboard, listEventTeams } from "@/lib/db/queries/event";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { formatScore, counted } from "@/lib/format";
import { eventPath } from "@/lib/hackathon/event-path";
import { loadPublicHackathon } from "@/lib/hackathon/page-context";
import { eventPhases, scoresArePublic } from "@/lib/hackathon/phases";
import { extraPrize } from "@/lib/hackathon/prize";
import { nextMilestone } from "@/lib/hackathon/rules";
import { formatDate, formatTime, formatWeekdayTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { PrizePending } from "@/components/features/prize-pending";

export const metadata: Metadata = { title: "Prehľad" };

const LINK = "inline-flex w-fit items-center gap-2 font-semibold underline underline-offset-4 hover:no-underline";

export default async function EventOverviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { h } = await loadPublicHackathon((await params).slug);
  const showScores = scoresArePublic(h);
  const [stats, content, teams, board] = await Promise.all([
    getEventStats(h.id),
    getHackathonContent(h.id),
    listEventTeams(h.id, { withTitles: false }),
    showScores ? getLiveLeaderboard(h.id) : null,
  ]);

  const now = new Date();
  const phases = eventPhases(h, now);
  const milestone = nextMilestone(h, now);
  const news = content.announcements.slice(0, 3);
  const agenda = content.schedule.map((item, i) => {
    const end = item.endsAt ?? content.schedule[i + 1]?.startsAt ?? new Date(item.startsAt.getTime() + 3600_000);
    return { ...item, state: now >= end ? "done" : now >= item.startsAt ? "now" : "todo" };
  });
  const current = agenda.find((a) => a.state === "now");
  const upcoming = agenda.filter((a) => a.state === "todo").slice(0, current ? 2 : 3);
  const top = board?.rows.filter((r) => r.judgeCount > 0).slice(0, 3) ?? [];
  const reviewPct = stats.reviewsExpected ? Math.round((stats.reviewsDone / stats.reviewsExpected) * 100) : 0;

  return (
    <div className="flex flex-col gap-14">
      {h.status === "judging" && <AutoRefresh seconds={15} />}
      {h.status === "live" && <AutoRefresh seconds={60} />}

      {/* ---------- hero ---------- */}
      <section className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-end">
        <div className="flex flex-col gap-5">
          <p className="type-label text-muted-foreground">
            Online hackathon{h.hostName && ` · hostí ${h.hostName}`} · {formatDate(h.startsAt)} – {formatDate(h.endsAt)}
          </p>
          <h1 className="type-display text-[clamp(2.75rem,6.5vw,5rem)] leading-[0.92]">{h.title}</h1>
          {h.tagline && <p className="max-w-2xl text-xl leading-normal text-muted-foreground">{h.tagline}</p>}
        </div>
        <DawnCountdown
          target={milestone ? milestone.at.toISOString() : null}
          from={(h.registrationOpensAt ?? h.createdAt).toISOString()}
          label={milestone ? milestone.label : h.status === "judging" ? "Hodnotí sa" : "Ukončené"}
          description={milestone ? `Odpočet: ${milestone.label}` : "Odpočet skončil"}
          className="mx-auto w-[220px] lg:mx-0 lg:w-full"
        />
      </section>

      <PhaseTimeline phases={phases} />

      {/* ---------- live numbers ---------- */}
      <section aria-labelledby="event-numbers">
        <h2 id="event-numbers" className="sr-only">
          Event v číslach
        </h2>
        <div className="grid grid-cols-2 border-t border-border md:grid-cols-4">
          <Stat label="Registrovaní" value={stats.registered} />
          <Stat label="Tímy" value={stats.teamCount} />
          <Stat
            label="Odovzdané projekty"
            value={stats.submitted}
            note={
              stats.drafts > 0
                ? `+ ${counted(stats.drafts, "rozpracovaný", "rozpracované", "rozpracovaných")}`
                : undefined
            }
          />
          <Stat
            label="Hodnotenie poroty"
            value={stats.reviewsExpected ? `${reviewPct} %` : "–"}
            note={
              stats.judges > 0
                ? `${stats.reviewsDone} z ${stats.reviewsExpected} hodnotení · ${counted(stats.judges, "porotca", "porotcovia", "porotcov")}`
                : "porota sa pripravuje"
            }
          />
        </div>
      </section>

      <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-14">
          {/* ---------- leaderboard teaser ---------- */}
          <section aria-labelledby="board-title" className="flex flex-col gap-5">
            <SectionTitle
              eyebrow={showScores ? "Naživo" : "Hodnotenie"}
              aside={
                <Link href={eventPath(h.slug, "/leaderboard")} className={LINK}>
                  Celý leaderboard <Arrow className="size-4" />
                </Link>
              }
            >
              <span id="board-title">{showScores ? "Priebežné poradie" : "Ako sa boduje"}</span>
            </SectionTitle>
            {showScores ? (
              top.length === 0 ? (
                <EmptyNote>Porota práve začína. Prvé body sa tu objavia hneď, ako ich porotcovia zadajú.</EmptyNote>
              ) : (
                <ol className="border-t border-border">
                  {top.map((r) => (
                    <li
                      key={r.submissionId}
                      className={cn(
                        "grid grid-cols-[3ch_minmax(0,1fr)_auto] items-center gap-4 border-b border-border px-1 py-4",
                        r.rank === 1 && "now-glow px-4",
                      )}
                    >
                      <span className="type-display text-3xl tabular-nums">{r.rank}.</span>
                      <span className="min-w-0">
                        <Link
                          href={eventPath(h.slug, `/teams/${r.teamId}`)}
                          className="text-lg font-semibold hover:underline"
                        >
                          {r.teamName}
                        </Link>
                        <span className="block truncate text-sm opacity-80">
                          {r.projectTitle} · porota {r.judgeCount}/{r.judgesExpected || "?"}
                        </span>
                      </span>
                      <span className="type-display text-3xl tabular-nums">{formatScore(r.total)}</span>
                    </li>
                  ))}
                </ol>
              )
            ) : (
              <p className="max-w-prose text-lg leading-relaxed text-muted-foreground">
                Každý projekt hodnotí porota podľa vážených kritérií. Body sa počas hodnotenia ukazujú naživo, takže
                uvidíš, ako sa poradie hýbe.{" "}
                <Link
                  href={eventPath(h.slug, "/leaderboard")}
                  className="font-semibold text-foreground underline underline-offset-4"
                >
                  Pozri kritériá a váhy
                </Link>
                .
              </p>
            )}
          </section>

          {/* ---------- teams ---------- */}
          <section aria-labelledby="teams-title" className="flex flex-col gap-5">
            <SectionTitle
              eyebrow={counted(teams.length, "tím", "tímy", "tímov")}
              aside={
                <Link href={eventPath(h.slug, "/teams")} className={LINK}>
                  Všetky tímy <Arrow className="size-4" />
                </Link>
              }
            >
              <span id="teams-title">Kto stavia</span>
            </SectionTitle>
            {teams.length === 0 ? (
              <EmptyNote>Zatiaľ tu nie je žiadny tím. Prvé tímy vzniknú po otvorení registrácie.</EmptyNote>
            ) : (
              <ul className="grid border-t border-border sm:grid-cols-2">
                {teams
                  .slice(-6)
                  .reverse()
                  .map((t) => (
                    <li
                      key={t.id}
                      className="flex flex-col gap-3 border-b border-border px-1 py-5 sm:odd:border-r sm:odd:pr-5 sm:even:pl-5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <ProjectStateTag state={t.project} />
                        {t.categoryName && (
                          <span className="text-xs text-muted-foreground tabular-nums">{t.categoryName}</span>
                        )}
                      </div>
                      <Link
                        href={eventPath(h.slug, `/teams/${t.id}`)}
                        className="type-display text-2xl leading-tight hover:underline"
                      >
                        {t.name}
                      </Link>
                      <MemberSquares members={t.members} />
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </div>

        {/* ---------- side: news, now/next, categories ---------- */}
        <aside className="flex flex-col gap-10">
          <section aria-labelledby="news-title" className="flex flex-col gap-4">
            <h2 id="news-title" className="type-display text-[28px] leading-none">
              Oznamy
            </h2>
            {news.length === 0 ? (
              <p className="text-sm text-muted-foreground">Organizátori zatiaľ nič neoznámili.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {news.map((a) => (
                  <li
                    key={a.id}
                    className={cn(
                      "rounded-2xl border p-4",
                      a.pinned ? "border-input bg-card" : "border-border bg-card",
                    )}
                  >
                    <p className="mb-1.5 text-xs text-muted-foreground tabular-nums">
                      {a.pinned && "Pripnuté · "}
                      {formatWeekdayTime(a.createdAt)}
                    </p>
                    <p className="leading-relaxed whitespace-pre-line">{a.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {(current || upcoming.length > 0) && (
            <section aria-labelledby="now-title" className="flex flex-col gap-4">
              <h2 id="now-title" className="type-display text-[28px] leading-none">
                Teraz a ďalej
              </h2>
              <ol className="border-t border-border">
                {[...(current ? [current] : []), ...upcoming].map((a) => (
                  <li
                    key={a.id}
                    className={cn(
                      "grid grid-cols-[64px_minmax(0,1fr)] gap-3 border-b border-border px-1 py-3",
                      a.state === "now" && "now-glow px-3",
                    )}
                  >
                    <span className="text-sm leading-6 tabular-nums">
                      {a.state === "now" ? "Teraz" : formatTime(a.startsAt)}
                    </span>
                    <span className="font-semibold">
                      {a.title}
                      {a.streamUrl && a.state === "now" && (
                        <a
                          href={a.streamUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block text-sm underline underline-offset-4"
                        >
                          Pripojiť sa na stream
                        </a>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
              <Link href={eventPath(h.slug, "/program")} className={LINK}>
                Celý program <Arrow className="size-4" />
              </Link>
            </section>
          )}

          {h.mainPrize && (
            <section aria-labelledby="prize-title" className="flex flex-col gap-3 rounded-2xl p-6 sunrise">
              <p className="type-label text-panel-muted">Hlavná cena</p>
              <h2 id="prize-title" className="type-display text-3xl leading-tight">
                {h.mainPrize}
              </h2>
              {content.categories.some((c) => extraPrize(c.prize, h.mainPrize)) ? (
                <ul className="mt-2 flex flex-col border-t border-panel-line">
                  {content.categories.map((c) => (
                    <li key={c.id} className="flex justify-between gap-3 border-b border-panel-line py-2.5 text-sm">
                      <span className="font-semibold">{c.name}</span>
                      {extraPrize(c.prize, h.mainPrize) && (
                        <span className="text-right text-xs text-panel-muted tabular-nums">
                          {extraPrize(c.prize, h.mainPrize)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                h.mainPrizeNote && <p className="text-sm text-panel-muted">{h.mainPrizeNote}</p>
              )}
              <PrizePending />
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
