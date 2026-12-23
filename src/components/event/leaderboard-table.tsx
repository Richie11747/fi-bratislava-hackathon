"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ScrollRegion } from "@/components/ui/scroll-region";
import { formatScore } from "@/lib/format";
import { cn } from "@/lib/utils";

export type BoardCriterion = { id: string; name: string; maxScore: number; weight: number };
export type BoardRow = {
  rank: number;
  submissionId: string;
  teamId: string;
  teamName: string;
  projectTitle: string;
  categoryName: string | null;
  byCriterion: Record<string, number>;
  total: number;
  judgeCount: number;
  judgesExpected: number;
};

/**
 * Remembers the previous ranks in this browser tab (sessionStorage) and returns how each project moved
 * since the last refresh: positive = moved up.
 */
function useRankMoves(storageKey: string, rows: BoardRow[]) {
  const [moves, setMoves] = useState<Record<string, number>>({});
  const signature = rows.map((r) => `${r.submissionId}:${r.rank}`).join("|");
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (last.current === signature) return;
    last.current = signature;
    let prev: Record<string, number> = {};
    try {
      prev = JSON.parse(sessionStorage.getItem(storageKey) ?? "{}");
    } catch {}
    const next: Record<string, number> = {};
    const delta: Record<string, number> = {};
    for (const r of rows) {
      next[r.submissionId] = r.rank;
      if (prev[r.submissionId] !== undefined && prev[r.submissionId] !== r.rank)
        delta[r.submissionId] = prev[r.submissionId] - r.rank;
    }
    sessionStorage.setItem(storageKey, JSON.stringify(next));
    setMoves(delta);
    // rows are captured through `signature`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, storageKey]);
  return moves;
}

function Move({ delta }: { delta: number | undefined }) {
  if (!delta)
    return (
      <span className="text-muted-foreground" aria-hidden>
        –
      </span>
    );
  const up = delta > 0;
  return (
    <span className={cn("text-xs font-semibold tabular-nums", up ? "text-success" : "text-destructive")}>
      {up ? "▲" : "▼"}
      {Math.abs(delta)}
      <span className="sr-only">{up ? " miest vyššie" : " miest nižšie"}</span>
    </span>
  );
}

/** Live leaderboard table (event hub) and its big-screen variant (present mode). */
export function LeaderboardTable({
  base,
  storageKey,
  criteria,
  rows,
  present = false,
  sortBy = null,
  onSort,
}: {
  /** Address of the event hub, e.g. /hackathons/x/event */
  base: string;
  storageKey: string;
  criteria: BoardCriterion[];
  rows: BoardRow[];
  present?: boolean;
  /** Criterion the rows are sorted by (null = official rank); headers become buttons when onSort is given. */
  sortBy?: string | null;
  onSort?: (criterionId: string | null) => void;
}) {
  const moves = useRankMoves(storageKey, rows);

  if (present)
    return (
      <ol className="flex flex-col">
        {rows.map((r) => (
          <li
            key={r.submissionId}
            className={cn(
              "grid grid-cols-[4ch_minmax(0,1fr)_auto] items-center gap-6 border-b border-panel-line py-[1.4vh]",
              r.rank === 1 && r.judgeCount > 0 && "-mx-[2vw] now-glow px-[2vw]",
            )}
          >
            <span className="type-display text-[5vh] leading-none tabular-nums">{r.rank}.</span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate type-display text-[4.4vh] leading-tight">{r.teamName}</span>
              <span className="truncate text-[1.9vh] tabular-nums opacity-80">
                {r.projectTitle}
                {r.categoryName && ` · ${r.categoryName}`} · porota {r.judgeCount}/{r.judgesExpected || "?"}
              </span>
            </span>
            <span className="flex items-center gap-4">
              <Move delta={moves[r.submissionId]} />
              <span className="type-display text-[5vh] leading-none tabular-nums">{formatScore(r.total)}</span>
            </span>
          </li>
        ))}
      </ol>
    );

  return (
    <ScrollRegion label="Živé poradie">
      <table className="w-full min-w-[720px] border-collapse text-left">
        <caption className="sr-only">Priebežné poradie projektov podľa bodov poroty</caption>
        <thead>
          <tr className="border-b border-border type-label text-muted-foreground">
            <th scope="col" className="w-14 py-3 pr-2 pl-1">
              #
            </th>
            <th scope="col" className="w-10 px-1 py-3">
              <span className="sr-only">Zmena poradia</span>
            </th>
            <th scope="col" className="px-2 py-3">
              Tím a projekt
            </th>
            {criteria.map((c) => (
              <th
                key={c.id}
                scope="col"
                className="px-2 py-3 text-right"
                title={`váha ${c.weight}, max ${c.maxScore}`}
                aria-sort={sortBy === c.id ? "descending" : undefined}
              >
                {onSort ? (
                  <button
                    type="button"
                    onClick={() => onSort(sortBy === c.id ? null : c.id)}
                    className={cn(
                      "inline-flex items-center gap-1 hover:text-foreground",
                      sortBy === c.id && "text-foreground",
                    )}
                  >
                    {c.name}
                    <span aria-hidden>{sortBy === c.id ? "▼" : "↕"}</span>
                    <span className="sr-only">
                      {sortBy === c.id ? ", zoradené, kliknutím zrušíš" : ", zoradiť podľa tohto kritéria"}
                    </span>
                  </button>
                ) : (
                  c.name
                )}
              </th>
            ))}
            <th scope="col" className="px-2 py-3 text-right">
              Porota
            </th>
            <th scope="col" className="w-48 py-3 pr-1 pl-2 text-right">
              Spolu / 100
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const leader = r.rank === 1 && r.judgeCount > 0;
            return (
              <tr
                key={r.submissionId}
                className={cn(
                  "border-b border-border",
                  leader && "now-glow",
                  !leader && moves[r.submissionId] && "animate-rise",
                )}
              >
                <td className="py-4 pr-2 pl-1 text-lg font-semibold tabular-nums">{r.rank}.</td>
                <td className="px-1 py-4">
                  <Move delta={moves[r.submissionId]} />
                </td>
                <td className="px-2 py-4">
                  <Link href={`${base}/teams/${r.teamId}`} className="font-semibold underline-offset-4 hover:underline">
                    {r.teamName}
                  </Link>
                  <span className={cn("block text-sm", leader ? "text-panel-muted" : "text-muted-foreground")}>
                    {r.projectTitle}
                    {r.categoryName && ` · ${r.categoryName}`}
                  </span>
                </td>
                {criteria.map((c) => (
                  <td key={c.id} className="px-2 py-4 text-right tabular-nums">
                    {r.judgeCount > 0 ? formatScore(r.byCriterion[c.id] ?? 0) : "–"}
                  </td>
                ))}
                <td className="px-2 py-4 text-right text-sm tabular-nums">
                  {r.judgeCount}/{r.judgesExpected || "?"}
                </td>
                <td className="py-4 pr-1 pl-2">
                  <span className="flex items-center justify-end gap-3">
                    <span
                      aria-hidden
                      className={cn("relative block h-2 w-24 overflow-hidden rounded-full", "bg-panel-line")}
                    >
                      <span
                        className={cn("absolute inset-y-0 left-0", "bg-spark")}
                        style={{ width: `${Math.min(100, r.total)}%` }}
                      />
                    </span>
                    <span className="w-12 text-right text-lg font-semibold tabular-nums">{formatScore(r.total)}</span>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </ScrollRegion>
  );
}
