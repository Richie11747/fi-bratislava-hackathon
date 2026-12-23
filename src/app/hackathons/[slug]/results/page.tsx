import type { Metadata } from "next";
import Link from "next/link";
import { Arrow, EmptyState, SetupNotice } from "@/components/features/hackathon-bits";
import { HackathonRoom } from "@/components/layout/hackathon-room";
import { SiteShell } from "@/components/layout/site-shell";
import { ScrollRegion } from "@/components/ui/scroll-region";
import { getCategoryWinners, getLeaderboard } from "@/lib/db/queries/results";
import { isDatabaseConfigured } from "@/lib/env";
import { formatScore } from "@/lib/format";
import { loadPublicHackathon } from "@/lib/hackathon/page-context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Výsledky" };

export default async function ResultsPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!isDatabaseConfigured())
    return (
      <SiteShell>
        <SetupNotice />
      </SiteShell>
    );
  const { slug } = await params;
  const { h, user } = await loadPublicHackathon(slug);
  const [{ criteria, rows }, categoryWinners] = await Promise.all([getLeaderboard(h.id), getCategoryWinners(h.id)]);
  const [winner] = rows;
  const shownCriteria = criteria.slice(0, 4);

  return (
    <HackathonRoom h={h} user={user} current="results">
      <div className="flex flex-col gap-10">
        <header className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-end">
          <div className="flex flex-col gap-4">
            <span className="type-label text-muted-foreground">Výsledky · {h.title}</span>
            <h1 className="type-display text-[clamp(3rem,7vw,5.25rem)] leading-[0.92]">
              {winner ? `Vyhráva ${winner.teamName}.` : "Poradie a víťazi."}
            </h1>
            <p className="max-w-xl text-lg leading-normal text-muted-foreground">
              Každý tím dostane od poroty písomnú spätnú väzbu. Poradie určuje vážený priemer{" "}
              {criteria.length > 0 ? `${criteria.length} kritérií` : "kritérií poroty"}.
            </p>
          </div>

          {winner && (
            <article className="flex animate-rise flex-col gap-3 rounded-2xl p-7 sunrise">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="type-label">1. miesto</span>
                {h.mainPrize && (
                  <span className="rounded-full border border-input px-3 py-1 text-sm font-semibold">
                    {h.mainPrize}
                  </span>
                )}
              </div>
              <span className="type-display text-[clamp(2.25rem,4vw,3rem)] leading-none">{winner.teamName}</span>
              <span className="text-[15px]">
                {[winner.projectTitle !== winner.teamName && winner.projectTitle, winner.categoryName]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <span className="flex items-baseline gap-2 pt-2">
                <span className="type-display text-5xl">{formatScore(winner.total)}</span>
                <span className="text-sm text-muted-foreground">/ 100 bodov</span>
              </span>
            </article>
          )}
        </header>

        {categoryWinners.length > 0 && (
          <section aria-labelledby="category-winners" className="flex flex-col gap-4">
            <h2 id="category-winners" className="type-display text-h3">
              Víťazi kategórií
            </h2>
            <ul className="grid gap-4 md:grid-cols-3">
              {categoryWinners.map((w) => (
                <li
                  key={`${w.categoryId}:${w.submissionId}`}
                  className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5"
                >
                  <span className="type-label text-muted-foreground">{w.categoryName}</span>
                  <span className="type-display text-2xl leading-tight">{w.teamName}</span>
                  {w.projectTitle !== w.teamName && (
                    <span className="text-sm text-muted-foreground">{w.projectTitle}</span>
                  )}
                  {w.prizeLabel && <span className="mt-auto pt-2 text-sm font-semibold">{w.prizeLabel}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {rows.length === 0 ? (
          <EmptyState title="Výsledky zatiaľ nie sú zverejnené.">
            <p>
              {h.status === "finished" || h.status === "judging"
                ? "Porota hodnotí projekty. Poradie zverejníme hneď po vyhlásení."
                : "Poradie sa zobrazí po skončení hackathonu a vyhlásení výsledkov."}
            </p>
          </EmptyState>
        ) : (
          <ScrollRegion label="Celkové poradie">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <caption className="sr-only">Celkové poradie tímov</caption>
              <thead>
                <tr className="border-b border-border type-label text-muted-foreground">
                  <th scope="col" className="w-12 px-3 py-3">
                    #
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Tím
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Kategória
                  </th>
                  {shownCriteria.map((c) => (
                    <th key={c.id} scope="col" className="px-3 py-3 text-right">
                      {c.name}
                    </th>
                  ))}
                  <th scope="col" className="w-56 px-3 py-3">
                    Spolu
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Cena
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const top = i === 0;
                  return (
                    <tr
                      key={r.submissionId}
                      className={cn(
                        "border-b border-border",
                        top ? "dark bg-background text-foreground" : "transition-colors hover:bg-muted",
                      )}
                    >
                      <td className="px-3 py-4 text-sm font-semibold tabular-nums">{r.rank}.</td>
                      <th scope="row" className="px-3 py-4 font-normal">
                        <span className="block font-semibold">{r.teamName}</span>
                        {r.projectTitle !== r.teamName && (
                          <span className="text-sm text-muted-foreground">{r.projectTitle}</span>
                        )}
                      </th>
                      <td className="px-3 py-4 text-sm text-muted-foreground">{r.categoryName ?? "—"}</td>
                      {shownCriteria.map((c) => (
                        <td key={c.id} className="px-3 py-4 text-right text-sm tabular-nums">
                          {formatScore(r.byCriterion[c.id] ?? 0)}
                        </td>
                      ))}
                      <td className="px-3 py-4">
                        <span className="flex items-center gap-3">
                          <span className="text-sm font-semibold tabular-nums">{formatScore(r.total)}</span>
                          <span
                            aria-hidden
                            className={cn("h-2 flex-1 rounded-full", top ? "bg-white/15" : "bg-border")}
                          >
                            <span
                              className={cn("block h-full origin-left animate-bar", top ? "bg-spark" : "bg-spark")}
                              style={{
                                width: `${Math.max(0, Math.min(100, r.total))}%`,
                                animationDelay: `${i * 0.08}s`,
                              }}
                            />
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-4 text-sm font-semibold">
                        {r.prizeLabel ?? (top ? h.mainPrize : null) ?? "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ScrollRegion>
        )}

        <div className="flex flex-wrap gap-x-8 gap-y-3">
          {rows.length > 0 && (
            <Link href={`/hackathons/${h.slug}/projects`} className="w-fit link-underline font-semibold">
              Pozrieť všetky projekty <Arrow className="inline size-4" />
            </Link>
          )}
          <Link href={`/hackathons/${h.slug}`} className="w-fit link-underline font-semibold">
            O hackathone <Arrow className="inline size-4" />
          </Link>
        </div>
      </div>
    </HackathonRoom>
  );
}
