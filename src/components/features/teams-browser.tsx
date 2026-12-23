"use client";

import Link from "next/link";
import { startTransition, useActionState, useMemo, useState } from "react";
import { Check } from "@/components/features/hackathon-bits";
import { requestToJoin } from "@/lib/actions/teams";
import { initialActionState } from "@/lib/actions/result";
import { cn } from "@/lib/utils";

type BrowserTeam = {
  id: string;
  name: string;
  description: string | null;
  categoryName: string | null;
  lookingForMembers: boolean;
  members: { userId: string; initials: string }[];
  memberCount: number;
  requested: boolean;
  mine: boolean;
};

const TINTS = ["bg-ember", "bg-foreground", "bg-panel-muted"];
const SENT_CLASS =
  "border-spark bg-spark-soft text-spark-soft-foreground flex h-[46px] w-full items-center justify-center gap-2.5 rounded-full border text-[15px] font-semibold";

function JoinButton({ teamId }: { teamId: string }) {
  const [state, action, pending] = useActionState(requestToJoin, initialActionState);
  if (state.ok)
    return (
      <button type="button" disabled className={SENT_CLASS}>
        <Check />
        Žiadosť odoslaná
      </button>
    );
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          const fd = new FormData();
          fd.set("teamId", teamId);
          startTransition(() => action(fd));
        }}
        className="h-[46px] cursor-pointer rounded-full border border-input text-[15px] font-semibold transition-colors hover:bg-foreground hover:text-background disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Odosielam…" : "Požiadať o vstup"}
      </button>
      {state.message && !state.ok && (
        <span role="alert" className="text-[13px] font-semibold text-destructive">
          {state.message}
        </span>
      )}
    </div>
  );
}

/** Team finder: search, category filter (toggle group), "only hiring" checkbox, cards with join states. */
export function TeamsBrowser({
  teams,
  categories,
  maxTeamSize,
  canRequest,
  lobbyHref,
}: {
  teams: BrowserTeam[];
  categories: string[];
  maxTeamSize: number;
  canRequest: boolean;
  lobbyHref: string;
}) {
  const [query, setQuery] = useState("");
  const [track, setTrack] = useState<string | null>(null);
  const [onlyHiring, setOnlyHiring] = useState(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter((t) => {
      const full = t.memberCount >= maxTeamSize;
      if (onlyHiring && (!t.lookingForMembers || full)) return false;
      if (track && t.categoryName !== track) return false;
      if (q && !`${t.name} ${t.description ?? ""} ${t.categoryName ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [teams, query, track, onlyHiring, maxTeamSize]);

  const pill = (active: boolean) =>
    cn(
      "h-11 cursor-pointer rounded-full border px-4 text-sm whitespace-nowrap transition-colors",
      active
        ? "border-foreground bg-foreground font-semibold text-background"
        : "border-input font-semibold hover:border-foreground hover:bg-foreground hover:text-background",
    );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-5 border-t border-b border-border py-3.5">
        <label className="relative flex w-full items-center sm:w-[300px]">
          <span className="sr-only">Hľadať tím alebo nápad</span>
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="absolute left-3 size-[18px] text-muted-foreground"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tím, nápad alebo kategória…"
            className="h-11 w-full rounded-sm border border-input bg-card pr-3 pl-10 text-[15px]"
          />
        </label>
        {categories.length > 0 && (
          <div role="group" aria-label="Kategória" className="flex max-w-full gap-1.5 overflow-x-auto">
            <button
              type="button"
              aria-pressed={track === null}
              onClick={() => setTrack(null)}
              className={pill(track === null)}
            >
              Všetky
            </button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={track === c}
                onClick={() => setTrack(c)}
                className={pill(track === c)}
              >
                {c}
              </button>
            ))}
          </div>
        )}
        <label className="flex cursor-pointer items-center gap-2.5 text-[15px] font-semibold lg:ml-auto">
          <input
            type="checkbox"
            checked={onlyHiring}
            onChange={(e) => setOnlyHiring(e.target.checked)}
            className="size-5 accent-spark"
          />
          Len tímy, ktoré hľadajú ľudí
        </label>
      </div>

      <p className="sr-only" role="status">
        Zobrazených tímov: {visible.length}
      </p>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-input p-8 text-muted-foreground">
          {teams.length === 0 ? "Zatiaľ tu nie je žiadny tím. Založ prvý!" : "Filtru nezodpovedá žiadny tím."}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((t, idx) => {
            const full = t.memberCount >= maxTeamSize;
            const free = Math.max(0, maxTeamSize - t.memberCount);
            return (
              <article
                key={t.id}
                className="flex lift animate-rise flex-col gap-3 rounded-2xl border border-border bg-card p-[22px]"
                style={{ animationDelay: `${Math.min(idx, 8) * 0.05}s` }}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="type-label text-muted-foreground">{t.categoryName ?? "Bez kategórie"}</span>
                  {full ? (
                    <span className="rounded-full border border-input px-2 py-0.5 text-xs font-semibold text-muted-foreground tabular-nums">
                      PLNÝ
                    </span>
                  ) : t.lookingForMembers ? (
                    <span className="rounded-full bg-primary px-2 py-[3px] text-xs font-semibold text-primary-foreground tabular-nums">
                      Hľadajú ľudí
                    </span>
                  ) : null}
                </div>
                <h3 className="type-display text-[26px] leading-tight">{t.name}</h3>
                <p className="text-[15px] leading-[1.45] text-muted-foreground">
                  {t.description ?? "Tím zatiaľ nepridal popis nápadu."}
                </p>
                <div
                  className="flex flex-wrap gap-1.5"
                  role="img"
                  aria-label={`${t.memberCount} z ${maxTeamSize} členov`}
                >
                  {t.members.map((m, i) => (
                    <span
                      key={m.userId}
                      className={cn(
                        "flex size-10 items-center justify-center rounded-full text-xs font-semibold text-ink",
                        TINTS[(i + idx) % TINTS.length],
                      )}
                    >
                      {m.initials}
                    </span>
                  ))}
                  {Array.from({ length: free }, (_, i) => (
                    <span
                      key={`free-${i}`}
                      className="flex size-9 items-center justify-center self-center rounded-full border border-dashed border-input text-muted-foreground"
                    >
                      +
                    </span>
                  ))}
                </div>
                <div className="mt-auto pt-2">
                  {t.mine ? (
                    <Link
                      href={lobbyHref}
                      className="flex h-[46px] items-center justify-center rounded-full bg-primary text-[15px] font-semibold text-primary-foreground transition-[background-color,box-shadow] hover:bg-accent"
                    >
                      Tvoj tím · otvoriť lobby
                    </Link>
                  ) : full ? (
                    <button
                      type="button"
                      disabled
                      className="h-[46px] w-full cursor-not-allowed rounded-full border border-border bg-muted text-[15px] font-semibold text-muted-foreground"
                    >
                      Tím je plný
                    </button>
                  ) : t.requested ? (
                    <button type="button" disabled className={SENT_CLASS}>
                      <Check />
                      Žiadosť odoslaná
                    </button>
                  ) : canRequest && t.lookingForMembers ? (
                    <JoinButton teamId={t.id} />
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
