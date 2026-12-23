import type { Metadata } from "next";
import Link from "next/link";
import { Arrow, Check, EmptyState, SectionTitle, StatusBadge } from "@/components/features/hackathon-bits";
import { listSubmissionsForJudging } from "@/lib/db/queries/judging";
import { listCriteria } from "@/lib/db/queries/results";
import { loadJudgeHackathon } from "@/lib/hackathon/page-context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Projekty na hodnotenie" };

export default async function JudgeHackathonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { h, user, categoryIds } = await loadJudgeHackathon(slug, `/judge/${slug}`);
  const [criteria, projects] = await Promise.all([
    listCriteria(h.id),
    listSubmissionsForJudging(h.id, user.id, categoryIds),
  ]);
  const mine = projects.filter((p) => !p.conflict); // declared conflicts don't count into the judge's work
  const done = mine.filter((p) => criteria.length > 0 && p.scoredCriteria >= criteria.length).length;
  const pct = mine.length ? Math.round((done / mine.length) * 100) : 0;
  const open = h.status === "judging";

  return (
    <div className="flex flex-col gap-8">
      <Link href="/judge" className="w-fit text-xs text-muted-foreground tabular-nums">
        ← Hodnotenie
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <SectionTitle as="h1" eyebrow="Porota">
            {h.title}
          </SectionTitle>
          <StatusBadge status={h.status} className="w-fit" />
        </div>
        <div className="flex min-w-[240px] flex-col gap-2">
          <span className="flex items-baseline justify-between gap-4">
            <span className="type-label text-muted-foreground">Tvoj postup</span>
            <span className="text-sm font-semibold tabular-nums">
              {done} / {mine.length} ohodnotených
            </span>
          </span>
          <span aria-hidden className="h-2 rounded-full bg-border">
            <span className="block h-full bg-spark transition-[width]" style={{ width: `${pct}%` }} />
          </span>
        </div>
      </div>

      {!open && (
        <p role="status" className="rounded-xl border border-warning/50 bg-card p-4 text-[15px]">
          {h.status === "finished"
            ? "Hackathon je ukončený, hodnotenie je uzavreté. Svoje hodnotenia vidíš iba na čítanie."
            : "Hodnotenie sa otvorí, keď organizátor prepne hackathon do fázy „Hodnotí sa“. Projekty si už môžeš prezrieť."}
        </p>
      )}
      {criteria.length === 0 && (
        <p role="status" className="rounded-xl border border-warning/50 bg-card p-4 text-[15px]">
          Organizátor ešte nenastavil kritériá hodnotenia.
        </p>
      )}

      {projects.length === 0 ? (
        <EmptyState title="Zatiaľ žiadne odovzdané projekty.">
          <p>Projekty sa tu zobrazia, keď ich tímy odovzdajú.</p>
        </EmptyState>
      ) : (
        <ul className="flex flex-col">
          {projects.map((p) => {
            const complete = criteria.length > 0 && p.scoredCriteria >= criteria.length;
            return (
              <li key={p.id} className="border-b border-border first:border-t">
                <Link
                  href={`/judge/${h.slug}/${p.id}`}
                  className="group flex flex-wrap items-center gap-4 px-2 py-5 transition-colors hover:bg-muted"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-full border",
                      complete ? "border-spark bg-spark text-ink" : "border-input",
                    )}
                  >
                    {complete && <Check className="size-4" />}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-semibold">
                      {p.teamName}
                      {p.title !== p.teamName && (
                        <span className="font-normal text-muted-foreground"> · {p.title}</span>
                      )}
                    </span>
                    {p.summary && <span className="line-clamp-1 text-sm text-muted-foreground">{p.summary}</span>}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {p.categoryIcon} {p.categoryName ?? "Bez kategórie"}
                  </span>
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    {p.conflict
                      ? "Konflikt záujmov"
                      : complete
                        ? "Ohodnotené"
                        : p.scoredCriteria > 0
                          ? "Rozpracované"
                          : open
                            ? "Ohodnotiť"
                            : "Zobraziť"}
                    <Arrow className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
