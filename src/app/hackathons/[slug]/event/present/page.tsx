import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SunMark } from "@/components/brand/dawn";
import { AutoRefresh } from "@/components/event/auto-refresh";
import { LeaderboardTable } from "@/components/event/leaderboard-table";
import { PresentControls } from "@/components/event/present-controls";
import { CountdownText } from "@/components/features/countdown";
import { getLiveLeaderboard } from "@/lib/db/queries/event";
import { isDatabaseConfigured } from "@/lib/env";
import { eventPath } from "@/lib/hackathon/event-path";
import { loadPublicHackathon } from "@/lib/hackathon/page-context";
import { scoresArePublic } from "@/lib/hackathon/phases";
import { nextMilestone } from "@/lib/hackathon/rules";
import { counted } from "@/lib/format";

export const metadata: Metadata = { title: "Na plátno", robots: { index: false } };

/** How many rows fit a 16:9 projector at the present-mode type size. */
const ON_SCREEN = 8;

/**
 * Projector view of one event: dark, no navigation, type sized to the viewport height.
 * During judging the leaderboard refreshes itself; before that it shows the next milestone countdown.
 */
export default async function PresentPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!isDatabaseConfigured()) notFound();
  const { h } = await loadPublicHackathon((await params).slug);

  const showScores = scoresArePublic(h);
  const board = showScores ? await getLiveLeaderboard(h.id) : null;
  const milestone = nextMilestone(h);
  const live = h.status === "judging";

  return (
    <main
      id="obsah"
      tabIndex={-1}
      className="dark flex min-h-dvh flex-col bg-background px-[4vw] py-[4vh] text-foreground outline-none"
    >
      {live && <AutoRefresh seconds={10} />}
      <header className="flex flex-wrap items-center gap-x-[2vw] gap-y-3">
        <SunMark className="size-[7vh] shrink-0 text-spark" />
        <div className="flex min-w-0 flex-1 basis-64 flex-col">
          <span className="text-[1.8vh] font-semibold text-ember tabular-nums">
            {live ? "● Naživo z poroty" : showScores ? "Konečné poradie" : "Event"}
          </span>
          <h1 className="truncate type-display text-[4.4vh] leading-tight">{h.title}</h1>
        </div>
        <div className="ml-auto flex items-center gap-4">
          <PresentControls />
          <Link
            href={eventPath(h.slug, "/leaderboard")}
            className="text-xs text-muted-foreground tabular-nums underline-offset-4 hover:underline"
          >
            Zavrieť
          </Link>
        </div>
      </header>

      <div className="mt-[4vh] flex flex-1 flex-col justify-center">
        {board && board.rows.length > 0 ? (
          <>
            <LeaderboardTable
              base={eventPath(h.slug)}
              present
              storageKey={`present:${h.id}`}
              criteria={board.criteria.map((c) => ({ id: c.id, name: c.name, maxScore: c.maxScore, weight: c.weight }))}
              rows={board.rows.slice(0, ON_SCREEN)}
            />
            {board.rows.length > ON_SCREEN && (
              <p className="mt-[2vh] text-[1.8vh] text-muted-foreground tabular-nums">
                + {counted(board.rows.length - ON_SCREEN, "ďalší tím", "ďalšie tímy", "ďalších tímov")} v leaderboarde
              </p>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-[3vh]">
            <span className="text-[2.2vh] text-ember tabular-nums">
              {milestone ? milestone.label : "Hodnotenie sa čoskoro začne"}
            </span>
            {milestone ? (
              <CountdownText
                target={milestone.at.toISOString()}
                className="type-display text-[min(18vh,17vw)] leading-none tabular-nums"
              />
            ) : (
              <span className="type-display text-[12vh] leading-none">Čoskoro.</span>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
