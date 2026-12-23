import type { Metadata } from "next";
import Link from "next/link";
import { AnnouncementsFeed } from "@/components/features/announcements-feed";
import { DawnCountdown } from "@/components/features/dawn-countdown";
import { Check, initials } from "@/components/features/hackathon-bits";
import { LookingSwitch } from "@/components/features/looking-switch";
import { MentoringPanel } from "@/components/features/mentoring-panel";
import { HackathonRoom } from "@/components/layout/hackathon-room";
import { getCurrentHackathon } from "@/lib/db/queries/event";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { listMentorSlots } from "@/lib/db/queries/mentoring";
import { getUserTeam } from "@/lib/db/queries/teams";
import type { Hackathon } from "@/lib/db/schema";
import { eventPath } from "@/lib/hackathon/event-path";
import { loadParticipantHackathon } from "@/lib/hackathon/page-context";
import { canManageTeams } from "@/lib/hackathon/rules";
import { submissionChecklist, submissionValues } from "@/lib/hackathon/submission-checklist";
import { dayKey, formatTime, formatWeekdayTime, TZ_LABEL } from "@/lib/time";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Lobby" };

type Phase = { label: string; state: "done" | "now" | "todo"; note?: string };

function phases(h: Hackathon, hasTeam: boolean, submitted: boolean): Phase[] {
  const judging = h.status === "judging";
  const finished = h.status === "finished";
  return [
    { label: "Registrácia", state: "done" },
    { label: "Tím", state: hasTeam ? "done" : "now" },
    {
      label: "Build",
      state: judging || finished || submitted ? "done" : h.status === "live" && hasTeam ? "now" : "todo",
    },
    { label: "Pitch pred porotou", state: finished ? "done" : judging ? "now" : "todo" },
    { label: "Výsledky", state: finished ? "now" : "todo" },
  ];
}

/** Before the start the drop counts to the start; afterwards to the submission deadline. */
function dropTarget(h: Hackathon, now: Date) {
  if (h.startsAt && h.startsAt > now)
    return { target: h.startsAt, from: h.registrationOpensAt ?? h.createdAt, label: "Do štartu" };
  const end = h.submissionDeadline ?? h.endsAt;
  return { target: end && end > now ? end : null, from: h.startsAt ?? h.createdAt, label: "Do odovzdania" };
}

const BTN_PRIMARY =
  "bg-primary text-primary-foreground hover:bg-accent text-center font-semibold transition-[background-color,box-shadow] rounded-full";
const BTN_OUTLINE =
  "border-input hover:bg-foreground hover:text-background rounded-full border text-center font-semibold transition-colors";

function freeLabel(n: number) {
  return n === 1 ? "voľné miesto" : n >= 2 && n <= 4 ? "voľné miesta" : "voľných miest";
}

export default async function LobbyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { h, user } = await loadParticipantHackathon(slug, `/hackathons/${slug}/lobby`);
  const [content, mine, slots, current] = await Promise.all([
    getHackathonContent(h.id),
    getUserTeam(h.id, user.id),
    listMentorSlots(h.id),
    getCurrentHackathon(),
  ]);
  // the hub shows one event only: link it from the lobby of that event, not from older years
  const inHub = current?.id === h.id;

  const now = new Date();
  const drop = dropTarget(h, now);
  const s = mine?.submission ?? null;
  // only what the organizers require; optional items are on the submission page
  const steps = submissionChecklist(h.requiredItems, submissionValues(s))
    .filter((i) => i.required)
    .map((i): [string, boolean] => [i.label, i.done]);
  const doneSteps = steps.filter(([, ok]) => ok).length;
  const category = content.categories.find((c) => c.id === mine?.team.categoryId);
  const free = mine ? Math.max(0, h.maxTeamSize - mine.members.length) : 0;
  const today = dayKey(now);

  // An agenda item is "now" from its start until its end (or the next item's start, or one hour).
  const agenda = content.schedule.map((item, i) => {
    const end = item.endsAt ?? content.schedule[i + 1]?.startsAt ?? new Date(item.startsAt.getTime() + 3600_000);
    const state = now >= end ? "done" : now >= item.startsAt ? "now" : "todo";
    return { ...item, state, sameDay: dayKey(item.startsAt) === today };
  });
  const deadline = h.submissionDeadline;
  // organizers usually list the deadline themselves: then don't repeat it
  const deadlineInAgenda = content.schedule.some((i) => i.startsAt.getTime() === deadline?.getTime());

  return (
    <HackathonRoom h={h} user={user} current="lobby">
      <div className="grid gap-11 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_360px]">
        {/* ---------- time & phases ---------- */}
        <section aria-label="Čas a fázy" className="flex flex-col gap-3.5">
          <span className="type-label text-muted-foreground">{drop.label}</span>
          <DawnCountdown
            target={drop.target?.toISOString() ?? null}
            from={drop.from.toISOString()}
            label={drop.target ? drop.label : "Uzavreté"}
            description="Svetlo obieha planétu, ako ubieha čas hackathonu"
            mode="hours"
            className="w-[240px] self-center"
          />
          <ol aria-label="Fázy hackathonu" className="mt-3.5 flex flex-col border-t border-border">
            {phases(h, Boolean(mine), Boolean(s?.submittedAt)).map((p) => (
              <li
                key={p.label}
                aria-current={p.state === "now" ? "step" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3.5 border-b border-border text-base",
                  p.state === "done" && "text-muted-foreground",
                  p.state === "now" && "font-semibold",
                )}
              >
                {p.state === "done" ? (
                  <span className="flex size-[22px] items-center justify-center rounded-full bg-spark text-ink">
                    <Check />
                  </span>
                ) : p.state === "now" ? (
                  <span aria-hidden className="size-[22px] animate-pulse-dot rounded-full bg-spark" />
                ) : (
                  <span aria-hidden className="mx-px size-5 rounded-full border border-input" />
                )}
                {p.label}
                {p.state === "done" && <span className="sr-only">(hotovo)</span>}
                {p.state === "now" ? (
                  <span className="ml-auto type-label text-spark">Teraz</span>
                ) : p.note ? (
                  <span className="ml-auto text-xs text-muted-foreground tabular-nums">{p.note}</span>
                ) : null}
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- announcements & agenda ---------- */}
        <section aria-label="Oznamy a agenda" className="flex min-w-0 flex-col gap-4">
          <AnnouncementsFeed
            hackathonId={h.id}
            initial={content.announcements.map((a) => ({
              id: a.id,
              body: a.body,
              pinned: a.pinned,
              createdAt: a.createdAt.toISOString(),
            }))}
          />

          <h2 className="mt-5 type-display text-[28px] leading-none">Agenda</h2>
          <p className="-mt-2 type-label text-muted-foreground">Časy: {TZ_LABEL}</p>
          {agenda.length === 0 ? (
            <p className="text-muted-foreground">Agendu organizátori ešte nezverejnili.</p>
          ) : (
            <ol className="border-t border-border">
              {agenda.map((a) => (
                <li
                  key={a.id}
                  aria-current={a.state === "now" ? "time" : undefined}
                  className={cn(
                    "grid min-h-[46px] grid-cols-[88px_minmax(0,1fr)_auto] items-center gap-4 px-2 py-2 text-base",
                    a.state === "now" ? "border-b border-border now-glow font-semibold" : "border-b border-border",
                    a.state === "done" && "text-muted-foreground",
                  )}
                >
                  <span className="text-sm tabular-nums">
                    {a.sameDay ? formatTime(a.startsAt) : formatWeekdayTime(a.startsAt)}
                  </span>
                  <span>
                    {a.streamUrl && a.state !== "done" ? (
                      <a
                        href={a.streamUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="underline-offset-4 hover:underline"
                      >
                        {a.title}
                      </a>
                    ) : (
                      a.title
                    )}
                  </span>
                  {a.state === "now" ? (
                    <span className="type-label">Teraz</span>
                  ) : a.state === "done" ? (
                    <span className="text-xs tabular-nums">hotovo</span>
                  ) : (
                    <span />
                  )}
                </li>
              ))}
              {deadline && deadline > now && !deadlineInAgenda && (
                <li className="grid min-h-[46px] grid-cols-[88px_minmax(0,1fr)_auto] items-center gap-4 border-b border-border px-2 text-base font-semibold">
                  <span className="text-sm tabular-nums">{formatWeekdayTime(deadline)}</span>
                  <span>Deadline odovzdania</span>
                  <span className="text-xs text-destructive tabular-nums">uzávierka</span>
                </li>
              )}
            </ol>
          )}
        </section>

        {/* ---------- my team & submission ---------- */}
        <aside
          aria-label="Môj tím a odovzdanie"
          className="flex flex-col gap-5 lg:col-span-2 lg:grid lg:grid-cols-2 lg:items-start xl:col-span-1 xl:flex xl:items-stretch"
        >
          {h.discordUrl && (
            <section aria-label="Komunita" className="flex flex-col gap-3 rounded-2xl p-[22px] sunrise">
              <span className="type-label">Komunita</span>
              <p className="text-[15px] leading-snug">Otázky na mentorov, hľadanie ľudí do tímu a rýchle oznamy.</p>
              <a
                href={h.discordUrl}
                target="_blank"
                rel="noreferrer"
                className="self-start rounded-full border border-input px-4 py-2 font-semibold transition-colors hover:bg-foreground hover:text-background"
              >
                Pripojiť sa na Discord <span aria-hidden>↗</span>
                <span className="sr-only"> (otvorí sa v novom okne)</span>
              </a>
            </section>
          )}
          {inHub && (
            <section
              aria-label="Event naživo"
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-[22px]"
            >
              <span className="type-label text-muted-foreground">Event naživo</span>
              <p className="text-[15px] leading-snug">
                Verejný prehľad pre všetkých: tímy, projekty, program a živé poradie.
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
                <Link href={eventPath(h.slug)} className="link-underline">
                  Prehľad eventu
                </Link>
                <Link href={eventPath(h.slug, "/leaderboard")} className="link-underline">
                  Leaderboard
                </Link>
                <Link href={eventPath(h.slug, "/program")} className="link-underline">
                  Program
                </Link>
              </div>
            </section>
          )}
          {mine ? (
            <section className="flex flex-col gap-3.5 rounded-2xl border border-border bg-card p-[22px]">
              <div className="flex items-center justify-between gap-3">
                <span className="type-label text-muted-foreground">Môj tím</span>
                {category && (
                  <span className="rounded-full border border-input px-2.5 py-1 text-xs font-semibold tabular-nums">
                    {category.name}
                  </span>
                )}
              </div>
              <Link
                href={`/hackathons/${slug}/team`}
                className="type-display text-[28px] leading-tight hover:text-spark"
              >
                {mine.team.name}
              </Link>
              <div
                className="flex flex-wrap gap-2"
                role="img"
                aria-label={`${mine.members.length} z ${h.maxTeamSize} členov`}
              >
                {mine.members.map((m) => (
                  <span
                    key={m.userId}
                    title={m.fullName ?? undefined}
                    className={cn(
                      "flex size-[52px] items-center justify-center rounded-full text-sm font-semibold",
                      m.userId === user.id ? "bg-ember text-ink" : "bg-spark-soft text-spark-soft-foreground",
                    )}
                  >
                    {m.userId === user.id ? "TY" : initials(m.fullName || m.email)}
                  </span>
                ))}
                {Array.from({ length: free }, (_, i) => (
                  <span
                    key={i}
                    className="flex size-[52px] items-center justify-center rounded-full border border-dashed border-input text-xl text-muted-foreground"
                  >
                    +
                  </span>
                ))}
              </div>
              <span className="text-[13px] text-muted-foreground tabular-nums">
                {mine.members.length} / {h.maxTeamSize} členov · {free} {freeLabel(free)}
              </span>
              <div className="flex items-center justify-between gap-3 border-t border-border pt-3.5 text-[15px] font-semibold">
                <span>Hľadáme ľudí</span>
                {mine.isLeader ? (
                  <LookingSwitch
                    teamId={mine.team.id}
                    initial={mine.team.lookingForMembers}
                    disabled={!canManageTeams(h)}
                  />
                ) : (
                  <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                    {mine.team.lookingForMembers ? "Áno" : "Nie"}
                  </span>
                )}
              </div>
              <Link href={`/hackathons/${slug}/team`} className={cn(BTN_OUTLINE, "p-3 text-[15px]")}>
                {mine.isLeader && free > 0 ? "Pozvať člena" : "Spravovať tím"}
              </Link>
            </section>
          ) : (
            <section className="flex flex-col gap-3.5 rounded-2xl border border-dashed border-input p-[22px]">
              <span className="type-label text-muted-foreground">Môj tím</span>
              <span className="type-display text-[28px] leading-tight">Zatiaľ nemáš tím</span>
              <p className="text-[15px] text-muted-foreground">
                Založ vlastný tím alebo sa pridaj k tímu, ktorý hľadá ľudí.
              </p>
              <Link href={`/hackathons/${slug}/team`} className={cn(BTN_PRIMARY, "p-3.5 text-[15px]")}>
                Založiť tím
              </Link>
              <Link href={`/hackathons/${slug}/teams`} className={cn(BTN_OUTLINE, "p-3 text-[15px]")}>
                Nájsť tím
              </Link>
            </section>
          )}

          {mine && (
            <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-[22px]">
              <div className="flex items-baseline justify-between">
                <span className="type-label text-muted-foreground">Odovzdanie</span>
                <span className="type-display text-2xl">
                  {doneSteps} / {steps.length}
                </span>
              </div>
              <div aria-hidden className="grid auto-cols-fr grid-flow-col gap-1">
                {steps.map(([label, ok], i) => (
                  <span
                    key={label}
                    className={cn("h-2 origin-left animate-bar rounded-full", ok ? "bg-spark" : "bg-border")}
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </div>
              <ul className="mt-1 flex flex-col gap-2.5 text-[15px]">
                {steps.map(([label, ok]) => (
                  <li key={label} className={cn("flex items-center gap-2.5", !ok && "text-muted-foreground")}>
                    {ok ? (
                      <span className="text-spark">
                        <Check />
                      </span>
                    ) : (
                      <span aria-hidden className="mx-0.5 size-2.5 rounded-full border border-input" />
                    )}
                    {label}
                    <span className="sr-only">{ok ? "(hotovo)" : "(chýba)"}</span>
                  </li>
                ))}
              </ul>
              {s?.submittedAt && (
                <p className="flex items-center gap-2 rounded-xl bg-spark-soft px-3 py-2 text-sm font-semibold text-spark-soft-foreground">
                  <Check /> Projekt je odovzdaný
                </p>
              )}
              <Link href={`/hackathons/${slug}/submit`} className={cn(BTN_PRIMARY, "mt-1.5 p-4 text-base")}>
                {s?.submittedAt ? "Upraviť odovzdanie →" : "Pokračovať v odovzdaní →"}
              </Link>
            </section>
          )}

          <MentoringPanel slots={slots} teamId={mine?.team.id ?? null} live={h.status === "live"} now={now} />
        </aside>
      </div>
    </HackathonRoom>
  );
}
