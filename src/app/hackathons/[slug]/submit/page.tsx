import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, Field, FieldError, IntentButton } from "@/components/features/action-form";
import { CountdownText } from "@/components/features/countdown";
import { Check } from "@/components/features/hackathon-bits";
import { SubmissionChecklist } from "@/components/features/submission-checklist";
import { CountedTextarea, DeckDropzone } from "@/components/features/submission-fields";
import { HackathonRoom } from "@/components/layout/hackathon-room";
import { Input } from "@/components/ui/input";
import { saveSubmission } from "@/lib/actions/submissions";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { getTeamFeedback, listCriteria } from "@/lib/db/queries/results";
import { getUserTeam } from "@/lib/db/queries/teams";
import { isDemoMode } from "@/lib/env";
import { formatScore } from "@/lib/format";
import { loadParticipantHackathon } from "@/lib/hackathon/page-context";
import { canEditSubmission } from "@/lib/hackathon/rules";
import { extraPrize } from "@/lib/hackathon/prize";
import { submissionValues, type SubmissionItemKey } from "@/lib/hackathon/submission-checklist";
import { getPitchDeckUrl } from "@/lib/storage";
import { formatDateTime, formatTime, formatWeekdayTime, TZ_LABEL } from "@/lib/time";

export const metadata: Metadata = { title: "Odovzdanie projektu" };

/** Shown until organizers enter their own criteria (then names and weights come from the DB). */
const DEFAULT_CRITERIA = [
  { name: "Problém a trh", description: "Je problém skutočný a dosť veľký? Kto zaň zaplatí?" },
  { name: "Riešenie", description: "Je riešenie originálne a dáva zmysel pre zákazníka?" },
  { name: "Prototyp", description: "Čo reálne funguje? Demo, kód, technická kvalita." },
  { name: "Tím a pitch", description: "Vie tím projekt dotiahnuť a jasne ho odprezentovať?" },
];

/** Numbered part of the form, so the team sees how much is ahead. */
function FormPart({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`cast-${n}`} className="flex flex-col gap-5">
      <h2 id={`cast-${n}`} className="flex items-baseline gap-3 type-display text-2xl">
        <span aria-hidden className="text-sm font-semibold tracking-normal text-spark tabular-nums">
          {String(n).padStart(2, "0")}
        </span>
        {title}
      </h2>
      <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">{children}</div>
    </section>
  );
}

export default async function SubmitPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { h, user } = await loadParticipantHackathon(slug, `/hackathons/${slug}/submit`);
  const mine = await getUserTeam(h.id, user.id);
  if (!mine) redirect(`/hackathons/${slug}/team`);

  const { team, submission: s } = mine;
  const [content, dbCriteria, deckUrl, feedback] = await Promise.all([
    getHackathonContent(h.id),
    listCriteria(h.id),
    s?.pitchDeckPath ? getPitchDeckUrl(s.pitchDeckPath).catch(() => null) : Promise.resolve(null),
    s ? getTeamFeedback(h.id, s.id) : Promise.resolve(null),
  ]);
  const editable = canEditSubmission(h, s?.locked ?? false);
  const req = (key: SubmissionItemKey) => (h.requiredItems.includes(key) ? " (povinné)" : "");
  const deadline = h.submissionDeadline;
  const deadlineAhead = h.status === "live" && deadline !== null && deadline > new Date();
  const category = content.categories.find((c) => c.id === team.categoryId);
  const totalWeight = dbCriteria.reduce((sum, c) => sum + c.weight, 0);
  const criteria =
    dbCriteria.length > 0
      ? dbCriteria.map((c) => ({
          name: c.name,
          description: c.description ?? "",
          weight: totalWeight > 0 ? `${Math.round((c.weight / totalWeight) * 100)} %` : null,
        }))
      : DEFAULT_CRITERIA.map((c) => ({ ...c, weight: null }));

  return (
    <HackathonRoom h={h} user={user} current="submit">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="flex min-w-0 flex-col gap-7">
          <header className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex flex-col gap-2.5">
              <span className="type-label text-muted-foreground">{team.name}</span>
              <h1 className="type-display text-[clamp(2.5rem,5vw,3.5rem)] leading-none">Odovzdanie projektu</h1>
              <span className="text-sm text-muted-foreground tabular-nums">
                {deadline ? (
                  <>
                    Uzávierka {formatWeekdayTime(deadline)}
                    {deadlineAhead && (
                      <>
                        {" · zostáva "}
                        <CountdownText target={deadline.toISOString()} className="font-semibold text-foreground" />
                      </>
                    )}
                  </>
                ) : (
                  "Uzávierku organizátori ešte nezverejnili."
                )}
              </span>
            </div>
            {s?.locked ? (
              <span className="rounded-full border border-input px-3.5 py-2.5 text-sm font-semibold">
                Uzamknuté organizátormi
              </span>
            ) : s?.submittedAt ? (
              <span className="flex items-center gap-2 rounded-full bg-spark px-3.5 py-2.5 text-sm font-semibold text-ink">
                <Check /> Odovzdané {formatDateTime(s.submittedAt)}
                <span className="sr-only">, {TZ_LABEL}</span>
              </span>
            ) : s ? (
              <span className="flex items-center gap-2 rounded-full bg-spark-soft px-3.5 py-2.5 text-sm font-semibold text-spark-soft-foreground">
                <Check /> Koncept uložený o {formatTime(s.updatedAt)}
              </span>
            ) : (
              <span className="rounded-full border border-dashed border-input px-3.5 py-2.5 text-sm font-semibold text-muted-foreground">
                Zatiaľ neuložené
              </span>
            )}
          </header>

          {!editable && (
            <p className="rounded-xl border border-warning/50 bg-card px-4 py-3 text-sm font-semibold">
              {h.status !== "live" && !s?.locked
                ? "Odovzdávanie sa otvorí, keď hackathon začne."
                : "Odovzdávanie je zatvorené. Projekt už nemožno meniť."}
            </p>
          )}

          <section aria-labelledby="zadanie" className="flex flex-col gap-2 border-y border-border py-5">
            <h2 id="zadanie" className="type-label text-muted-foreground">
              Vaše zadanie
            </h2>
            {category ? (
              <>
                <p className="type-display text-[28px] leading-tight">{category.name}</p>
                {category.description && <p className="text-lg leading-normal">{category.description}</p>}
                <p className="text-[15px] leading-normal text-muted-foreground">
                  Postavte funkčný prototyp v tejto kategórii.
                  {extraPrize(category.prize, h.mainPrize) && ` Cena: ${extraPrize(category.prize, h.mainPrize)}.`}
                </p>
              </>
            ) : (
              <p className="text-[15px]">
                Tím ešte nemá kategóriu.{" "}
                <Link href={`/hackathons/${slug}/team`} className="font-semibold underline underline-offset-4">
                  Vyberte ju na stránke Môj tím
                </Link>
                .
              </p>
            )}
          </section>

          <ActionForm action={saveSubmission} hideSubmit>
            <fieldset disabled={!editable} className="flex flex-col gap-10 disabled:opacity-70">
              <input type="hidden" name="teamId" value={team.id} />
              <FormPart n={1} title="Projekt">
                <Field label="Názov projektu (povinné)" name="title" hint="Uvidí ho porota aj verejnosť.">
                  <Input id="title" name="title" defaultValue={s?.title ?? ""} maxLength={120} required />
                </Field>
                <Field label="Technológie" name="techStack" hint="Oddeľ čiarkou, napr. Next.js, Python">
                  <Input id="techStack" name="techStack" defaultValue={s?.techStack.join(", ") ?? ""} />
                </Field>
                <Field
                  label={`Jednou vetou${req("summary")}`}
                  name="summary"
                  hint="Toto porota uvidí ako prvé."
                  className="md:col-span-2"
                >
                  <CountedTextarea name="summary" max={280} rows={2} defaultValue={s?.summary ?? ""} />
                </Field>
                <Field
                  label={`Popis${req("description")}`}
                  name="description"
                  hint="Problém, riešenie, pre koho, čo ste postavili."
                  className="md:col-span-2"
                >
                  <CountedTextarea name="description" max={10000} rows={6} defaultValue={s?.description ?? ""} />
                </Field>
              </FormPart>

              <FormPart n={2} title="Čo funguje">
                <Field label={`Repozitár${req("repoUrl")}`} name="repoUrl" hint="Kód, ktorý vznikol počas hackathonu.">
                  <Input
                    id="repoUrl"
                    name="repoUrl"
                    type="url"
                    defaultValue={s?.repoUrl ?? ""}
                    placeholder="https://github.com/…"
                  />
                </Field>
                <Field label={`Demo${req("demoUrl")}`} name="demoUrl" hint="Odkaz, ktorý si porota vie otvoriť.">
                  <Input
                    id="demoUrl"
                    name="demoUrl"
                    type="url"
                    defaultValue={s?.demoUrl ?? ""}
                    placeholder="https://…"
                  />
                </Field>
              </FormPart>

              <FormPart n={3} title="Prezentácia">
                <Field
                  label={`Video do 3 min${req("videoUrl")}`}
                  name="videoUrl"
                  hint="YouTube, Vimeo alebo Loom. Stačí neverejný odkaz."
                  className="md:col-span-2"
                >
                  <Input
                    id="videoUrl"
                    name="videoUrl"
                    type="url"
                    defaultValue={s?.videoUrl ?? ""}
                    placeholder="https://youtu.be/…"
                  />
                </Field>
                <div className="flex flex-col gap-2 md:col-span-2">
                  <label htmlFor="pitchDeck" className="text-sm leading-none font-semibold">
                    Pitch deck (PDF){req("pitchDeck")}
                  </label>
                  <DeckDropzone
                    name="pitchDeck"
                    disabled={!editable}
                    currentUrl={deckUrl}
                    uploadForTeam={isDemoMode() ? undefined : team.id}
                  />
                  <FieldError name="pitchDeck" />
                </div>
              </FormPart>

              <div className="flex flex-col gap-1.5">
                <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-normal">
                  <input
                    type="checkbox"
                    name="confirmRules"
                    defaultChecked={Boolean(s?.submittedAt)}
                    aria-describedby="confirmRules-error"
                    className="mt-0.5 size-5 shrink-0 accent-spark"
                  />
                  Potvrdzujem, že projekt vznikol počas hackathonu a súhlasím s pravidlami.
                </label>
                <FieldError name="confirmRules" />
              </div>

              {editable && (
                <div className="flex flex-wrap items-center gap-4">
                  <IntentButton value="submit" size="lg" className="px-7 text-[17px]">
                    {s?.submittedAt ? "Uložiť a odovzdať →" : "Odoslať projekt →"}
                  </IntentButton>
                  <IntentButton value="save" variant="outline" size="lg">
                    Uložiť koncept
                  </IntentButton>
                  {s?.submittedAt && (
                    <IntentButton value="unsubmit" variant="ghost">
                      Stiahnuť odovzdanie
                    </IntentButton>
                  )}
                  <span className="text-sm text-muted-foreground">Upravovať môžeš až do uzávierky.</span>
                </div>
              )}
            </fieldset>
          </ActionForm>
        </div>

        <aside className="flex flex-col gap-5 lg:sticky lg:top-6 lg:self-start">
          {feedback && (
            <section
              aria-labelledby="feedback"
              className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-7"
            >
              <h2 id="feedback" className="type-label text-muted-foreground">
                Spätná väzba poroty
              </h2>
              <div className="flex items-baseline justify-between gap-4">
                <span className="type-display text-[32px] leading-none">
                  {feedback.rank}. miesto <span className="text-lg text-muted-foreground">z {feedback.of}</span>
                </span>
                <span className="text-sm font-semibold tabular-nums">{formatScore(feedback.total)} / 100</span>
              </div>
              <ul className="flex flex-col gap-2 text-sm">
                {feedback.criteria.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <span>{c.name}</span>
                    <span className="tabular-nums">
                      {formatScore(feedback.byCriterion[c.id] ?? 0)} / {c.maxScore}
                    </span>
                  </li>
                ))}
              </ul>
              {feedback.comments.length > 0 && (
                <ul className="flex flex-col gap-3 border-t border-border pt-4">
                  {feedback.comments.map((c, i) => (
                    <li key={i} className="flex flex-col gap-0.5">
                      <span className="type-label text-muted-foreground">{c.criterion}</span>
                      <span className="text-[15px] leading-normal">„{c.text}“</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
          {editable && <SubmissionChecklist required={h.requiredItems} saved={submissionValues(s)} />}
          <section
            aria-labelledby="kriteria"
            className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-7"
          >
            <h2 id="kriteria" className="type-label text-muted-foreground">
              Čo hodnotí porota
            </h2>
            <ol className="flex flex-col">
              {criteria.map((c, i) => (
                <li key={c.name} className="grid grid-cols-[36px_minmax(0,1fr)_auto] gap-3 border-t border-border py-4">
                  <span className="text-sm text-panel-muted tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <div className="flex flex-col gap-1">
                    <span className="text-lg font-semibold">{c.name}</span>
                    {c.description && (
                      <span className="text-sm leading-normal text-muted-foreground">{c.description}</span>
                    )}
                  </div>
                  <span className="text-sm text-panel-muted tabular-nums">{c.weight ?? "[váha]"}</span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </HackathonRoom>
  );
}
