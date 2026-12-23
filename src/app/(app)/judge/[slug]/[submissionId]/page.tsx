import type { Metadata } from "next";
import { AiSummary } from "@/components/features/ai-summary";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, FieldError } from "@/components/features/action-form";
import { Arrow } from "@/components/features/hackathon-bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { saveScores, setJudgeConflict } from "@/lib/actions/judging";
import { getSubmissionForJudging, listJudgeScores, listSubmissionsForJudging } from "@/lib/db/queries/judging";
import { listCriteria } from "@/lib/db/queries/results";
import { loadJudgeHackathon } from "@/lib/hackathon/page-context";
import { getPitchDeckUrl } from "@/lib/storage";
import { cn, isUuid } from "@/lib/utils";

export const metadata: Metadata = { title: "Hodnotenie projektu" };

function ProjectLink({ href, label }: { href: string | null; label: string }) {
  if (!href) return null;
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href} target="_blank" rel="noopener noreferrer">
        {label} ↗
      </a>
    </Button>
  );
}

/** 0..max as a row of radio "keys". Plain HTML, works without JS and with the keyboard (arrow keys). */
function ScorePicker({ name, max, value }: { name: string; max: number; value?: number }) {
  if (max > 20)
    return (
      <input
        type="number"
        name={name}
        min={0}
        max={max}
        defaultValue={value}
        className="h-12 w-28 rounded-full border border-input px-3 tabular-nums"
      />
    );
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${max + 1}, minmax(0, 1fr))` }}>
      {Array.from({ length: max + 1 }, (_, n) => (
        <label key={n} className="min-w-0 cursor-pointer">
          <input type="radio" name={name} value={n} defaultChecked={value === n} className="peer sr-only" />
          <span
            className={cn(
              "grid h-10 place-items-center rounded-full border border-input text-sm font-semibold tabular-nums transition-colors",
              "peer-checked:border-spark peer-checked:bg-spark peer-checked:text-ink",
              "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 hover:border-spark",
            )}
          >
            {n}
          </span>
        </label>
      ))}
    </div>
  );
}

export default async function JudgeSubmissionPage({
  params,
}: {
  params: Promise<{ slug: string; submissionId: string }>;
}) {
  const { slug, submissionId } = await params;
  if (!isUuid(submissionId)) notFound();
  const { h, user, categoryIds } = await loadJudgeHackathon(slug, `/judge/${slug}/${submissionId}`);
  const row = await getSubmissionForJudging(submissionId);
  if (!row || row.submission.hackathonId !== h.id || !row.submission.submittedAt) notFound();
  if (categoryIds && (!row.categoryId || !categoryIds.includes(row.categoryId))) notFound();

  const s = row.submission;
  const [criteria, mine, all, deckUrl] = await Promise.all([
    listCriteria(h.id),
    listJudgeScores(s.id, user.id),
    listSubmissionsForJudging(h.id, user.id, categoryIds),
    s.pitchDeckPath ? getPitchDeckUrl(s.pitchDeckPath).catch(() => null) : Promise.resolve(null),
  ]);
  const byCriterion = new Map(mine.map((m) => [m.criterionId, m]));
  const open = h.status === "judging";
  const conflict = all.some((p) => p.id === s.id && p.conflict);
  const next = all.find((p) => p.id !== s.id && !p.conflict && p.scoredCriteria < criteria.length);
  const totalWeight = criteria.reduce((a, c) => a + c.weight, 0) || 1;

  return (
    <div className="flex flex-col gap-8">
      <Link href={`/judge/${h.slug}`} className="w-fit text-xs text-muted-foreground tabular-nums">
        ← Projekty · {h.title}
      </Link>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <article className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">
              {row.categoryIcon} {row.categoryName ?? "Bez kategórie"}
            </Badge>
            <span className="text-xs text-muted-foreground tabular-nums">Tím {row.teamName}</span>
          </div>
          <h1 className="type-display text-[clamp(2.25rem,5vw,3.25rem)] leading-none">{s.title}</h1>
          {s.summary && <p className="text-lg leading-normal">{s.summary}</p>}
          {s.aiSummary && <AiSummary text={s.aiSummary} />}
          <div className="flex flex-wrap gap-2">
            <ProjectLink href={s.demoUrl} label="Demo" />
            <ProjectLink href={s.repoUrl} label="Repozitár" />
            <ProjectLink href={s.videoUrl} label="Video" />
            <ProjectLink href={deckUrl} label="Pitch deck" />
          </div>
          {s.description && s.description !== s.summary && (
            <div className="flex flex-col gap-2 border-t border-border pt-5">
              <h2 className="type-label text-muted-foreground">Popis</h2>
              <p className="text-[15px] leading-relaxed whitespace-pre-line">{s.description}</p>
            </div>
          )}
          {s.techStack.length > 0 && (
            <div className="flex flex-col gap-2">
              <h2 className="type-label text-muted-foreground">Technológie</h2>
              <div className="flex flex-wrap gap-1.5">
                {s.techStack.map((t) => (
                  <Badge key={t} variant="muted">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </article>

        <section
          aria-labelledby="score-title"
          className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6"
        >
          <div className="flex flex-col gap-1">
            <h2 id="score-title" className="type-display text-h3">
              Tvoje hodnotenie
            </h2>
            <p className="text-sm text-muted-foreground">
              {conflict
                ? "Pri tomto tíme máš zapísaný konflikt záujmov, projekt nehodnotíš."
                : open
                  ? "Ohodnoť každé kritérium. Poznámky sú voliteľné a pomôžu tímu."
                  : "Hodnotenie nie je otvorené, formulár je iba na čítanie."}
            </p>
          </div>

          {conflict ? null : criteria.length === 0 ? (
            <p className="text-muted-foreground">Organizátor ešte nenastavil kritériá.</p>
          ) : (
            <ActionForm action={saveScores} submitLabel="Uložiť hodnotenie" hideSubmit={!open}>
              <input type="hidden" name="submissionId" value={s.id} />
              <fieldset disabled={!open} className="flex flex-col gap-6">
                {criteria.map((c) => {
                  const current = byCriterion.get(c.id);
                  return (
                    <fieldset
                      key={c.id}
                      className="flex flex-col gap-3 border-t border-border pt-5 first:border-t-0 first:pt-0"
                    >
                      <legend className="sr-only">{c.name}</legend>
                      <div aria-hidden className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold">{c.name}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          váha {Math.round((c.weight / totalWeight) * 100)} % · 0–{c.maxScore}
                        </span>
                      </div>
                      {c.description && <p className="-mt-1 text-sm text-muted-foreground">{c.description}</p>}
                      <ScorePicker name={`score.${c.id}`} max={c.maxScore} value={current?.value} />
                      <FieldError name={`score.${c.id}`} />
                      <Textarea
                        name={`comment.${c.id}`}
                        aria-label={`Poznámka: ${c.name}`}
                        placeholder="Poznámka (voliteľné)"
                        rows={2}
                        defaultValue={current?.comment ?? ""}
                      />
                    </fieldset>
                  );
                })}
              </fieldset>
            </ActionForm>
          )}

          {open && (
            <div className="border-t border-border pt-4">
              <ActionForm
                key={String(conflict)}
                action={setJudgeConflict}
                submitLabel={conflict ? "Zrušiť konflikt záujmov" : "Mám konflikt záujmov"}
                variant="outline"
                size="sm"
                confirm={conflict ? undefined : "Zapísať konflikt záujmov? Tvoje body pri tomto projekte sa zmažú."}
              >
                <input type="hidden" name="submissionId" value={s.id} />
                <input type="hidden" name="conflict" value={conflict ? "0" : "1"} />
                {!conflict && (
                  <p className="text-sm text-muted-foreground">
                    Rodina, spoločná firma alebo investícia v tíme? Projekt nehodnoť.
                  </p>
                )}
              </ActionForm>
            </div>
          )}

          {next && (
            <Link
              href={`/judge/${h.slug}/${next.id}`}
              className="flex items-center justify-between gap-3 border-t border-border pt-4 text-sm font-semibold hover:text-spark"
            >
              <span>
                Ďalší projekt: {next.teamName} · {next.title}
              </span>
              <Arrow className="size-4" />
            </Link>
          )}
        </section>
      </div>
    </div>
  );
}
