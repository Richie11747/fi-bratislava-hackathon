"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { EmptyNote } from "@/components/event/empty-note";
import { FilterChip } from "@/components/event/filter-chip";
import { LeaderboardTable, type BoardCriterion, type BoardRow } from "@/components/event/leaderboard-table";
import { useNow } from "@/components/features/use-now";
import { sortBoardRows } from "@/lib/hackathon/event-filters";
import { cn } from "@/lib/utils";

function ago(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 5) return "práve teraz";
  if (s < 60) return `pred ${s} s`;
  return `pred ${Math.floor(s / 60)} min`;
}

/**
 * Interactive live leaderboard: category filter, sort by criterion, auto refresh every `refreshSeconds`
 * while the tab is visible (pausable) and a manual "refresh now". Ranks always stay the official ones.
 */
export function LiveBoard({
  base,
  criteria,
  rows,
  categories,
  storageKey,
  generatedAt,
  refreshSeconds,
}: {
  /** Address of the event hub, e.g. /hackathons/x/event */
  base: string;
  criteria: BoardCriterion[];
  rows: BoardRow[];
  categories: string[];
  storageKey: string;
  generatedAt: string;
  /** null = results are final, nothing to refresh */
  refreshSeconds: number | null;
}) {
  const router = useRouter();
  const now = useNow();
  const [pending, startTransition] = useTransition();
  const [category, setCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);

  const refresh = () => startTransition(() => router.refresh());

  useEffect(() => {
    if (!refreshSeconds || paused) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") startTransition(() => router.refresh());
    }, refreshSeconds * 1000);
    return () => window.clearInterval(id);
  }, [refreshSeconds, paused, router]);

  const shown = useMemo(
    () => sortBoardRows(category ? rows.filter((r) => r.categoryName === category) : rows, sortBy),
    [rows, category, sortBy],
  );
  const scored = rows.filter((r) => r.judgeCount > 0).length;
  const age = now ? now - Date.parse(generatedAt) : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {categories.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kategória">
            {[null, ...categories].map((c) => (
              <FilterChip key={c ?? "all"} tone="ink" pressed={category === c} onClick={() => setCategory(c)}>
                {c ?? "Všetky"}
              </FilterChip>
            ))}
          </div>
        ) : (
          <span />
        )}

        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          {refreshSeconds ? (
            <>
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={cn("size-2.5 rounded-full", paused ? "bg-muted-foreground" : "animate-pulse-dot bg-spark")}
                />
                <span className="font-semibold">{paused ? "Pozastavené" : "Naživo"}</span>· aktualizované{" "}
                {age === null ? "…" : ago(age)}
              </span>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-pressed={paused}
                className="rounded-full border border-input px-2.5 py-1 font-semibold hover:border-foreground"
              >
                {paused ? "Pokračovať" : "Pozastaviť"}
              </button>
              <button
                type="button"
                onClick={refresh}
                disabled={pending}
                className="rounded-full border border-input px-2.5 py-1 font-semibold hover:bg-foreground hover:text-background disabled:opacity-60"
              >
                {pending ? "Načítavam…" : "Obnoviť teraz"}
              </button>
            </>
          ) : (
            <span className="font-semibold">Konečné výsledky</span>
          )}
        </div>
      </div>

      {sortBy && (
        <p className="text-sm">
          Zoradené podľa kritéria <strong>{criteria.find((c) => c.id === sortBy)?.name}</strong>. Poradie (#) ostáva
          podľa súčtu.{" "}
          <button type="button" onClick={() => setSortBy(null)} className="font-semibold underline underline-offset-4">
            Zoradiť podľa poradia
          </button>
        </p>
      )}

      {shown.length === 0 ? (
        <EmptyNote>V tejto kategórii zatiaľ nie je odovzdaný projekt.</EmptyNote>
      ) : (
        <LeaderboardTable
          base={base}
          storageKey={storageKey}
          criteria={criteria}
          rows={shown}
          sortBy={sortBy}
          onSort={setSortBy}
        />
      )}

      <p className="text-xs text-muted-foreground tabular-nums">
        Ohodnotené {scored} z {rows.length} projektov · ▲▼ ukazuje posun od tvojho posledného načítania
      </p>
    </div>
  );
}
