import type { Metadata } from "next";
import Link from "next/link";
import { EmptyNote } from "@/components/event/empty-note";
import { LiveBoard } from "@/components/event/live-board";
import { SectionTitle } from "@/components/features/hackathon-bits";
import { getLiveLeaderboard } from "@/lib/db/queries/event";
import { listCriteria } from "@/lib/db/queries/results";
import { eventPath } from "@/lib/hackathon/event-path";
import { loadPublicHackathon } from "@/lib/hackathon/page-context";
import { scoresArePublic } from "@/lib/hackathon/phases";

export const metadata: Metadata = { title: "Leaderboard" };

export default async function EventLeaderboardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { h } = await loadPublicHackathon((await params).slug);

  if (!scoresArePublic(h)) {
    const criteria = await listCriteria(h.id);
    const totalWeight = criteria.reduce((a, c) => a + c.weight, 0) || 1;
    return (
      <div className="flex flex-col gap-10">
        <SectionTitle as="h1" eyebrow="Hodnotenie">
          Ako sa boduje
        </SectionTitle>
        <p className="max-w-prose text-lg leading-relaxed text-muted-foreground">
          Leaderboard sa rozbehne, keď organizátori spustia hodnotenie. Potom sa tu body poroty ukazujú naživo a stránka
          sa sama obnovuje. Každý projekt hodnotí porota podľa týchto kritérií:
        </p>
        {criteria.length === 0 ? (
          <EmptyNote>Kritériá ešte organizátori dopĺňajú.</EmptyNote>
        ) : (
          <ul className="border-t border-border">
            {criteria.map((c) => {
              const pct = Math.round((c.weight / totalWeight) * 100);
              return (
                <li
                  key={c.id}
                  className="grid gap-3 border-b border-border py-5 md:grid-cols-[minmax(0,1fr)_240px] md:items-center"
                >
                  <div className="flex flex-col gap-1">
                    <p className="text-xl font-semibold">{c.name}</p>
                    {c.description && <p className="leading-relaxed text-muted-foreground">{c.description}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span aria-hidden className="relative block h-2 flex-1 overflow-hidden rounded-full bg-panel-line">
                      <span
                        className="absolute inset-y-0 left-0 origin-left animate-bar bg-spark"
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                    <span className="w-28 text-right text-sm tabular-nums">
                      {pct} % · max {c.maxScore}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  const board = await getLiveLeaderboard(h.id);
  const categories = [...new Set(board.rows.map((r) => r.categoryName).filter((c): c is string => Boolean(c)))];
  const live = h.status === "judging";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionTitle as="h1" eyebrow={live ? "Naživo z poroty" : "Hodnotenie skončilo"}>
          {live ? "Priebežné poradie" : "Konečné poradie"}
        </SectionTitle>
        <Link href={eventPath(h.slug, "/present")} className="link-underline text-sm font-semibold">
          Na plátno ↗
        </Link>
      </div>
      <LiveBoard
        base={eventPath(h.slug)}
        criteria={board.criteria.map((c) => ({ id: c.id, name: c.name, maxScore: c.maxScore, weight: c.weight }))}
        rows={board.rows}
        categories={categories}
        storageKey={`board:${h.id}`}
        generatedAt={new Date().toISOString()}
        refreshSeconds={live ? 15 : null}
      />
    </div>
  );
}
