import type { Metadata } from "next";
import { ActionForm, Field } from "@/components/features/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  addCriterion,
  assignJudge,
  deleteCriterion,
  generateAiSummaries,
  publishResults,
  removeJudge,
  unpublishResults,
} from "@/lib/actions/admin";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { getAiSummaryStatus } from "@/lib/db/queries/admin";
import { aiSummariesAvailable } from "@/lib/ai/project-summary";
import { areResultsPublished, getRankingPreview, listJudgeAssignments } from "@/lib/db/queries/judging";
import { AdminHackathonHeader, DeleteButton, EditRow, MoveButtons, loadAdminHackathon } from "../admin-bits";
import { moveCriterion, updateCriterion } from "@/lib/actions/admin-manage";
import { ScrollRegion } from "@/components/ui/scroll-region";
import { formatScore } from "@/lib/format";

export const metadata: Metadata = { title: "Hodnotenie a výsledky" };

export default async function AdminJudgingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await loadAdminHackathon(id);
  const [content, ranking, judges, published, aiStatus] = await Promise.all([
    getHackathonContent(h.id),
    getRankingPreview(h.id),
    listJudgeAssignments(h.id),
    areResultsPublished(h.id),
    getAiSummaryStatus(h.id),
  ]);
  const ai = aiSummariesAvailable();
  const aiMissing = aiStatus.submitted - aiStatus.withSummary;
  const { criteria } = ranking;
  const totalWeight = criteria.reduce((a, c) => a + c.weight, 0) || 1;
  const canPublish = h.status === "judging" || h.status === "finished";
  const unscored = ranking.rows.filter((r) => r.judgeCount === 0).length;

  return (
    <div className="flex flex-col gap-8">
      <AdminHackathonHeader h={h} current="judging" />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="glass">
          <CardHeader>
            <CardTitle>Kritériá</CardTitle>
            <CardDescription>Celkové skóre je vážený priemer prepočítaný na 0–100 bodov.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {criteria.map((c, i) => (
              <EditRow
                key={c.id}
                summary={
                  <>
                    <span className="font-semibold">{c.name}</span>{" "}
                    <span className="text-xs text-muted-foreground tabular-nums">
                      · {Math.round((c.weight / totalWeight) * 100)} % · 0–{c.maxScore}
                    </span>
                  </>
                }
                actions={
                  <MoveButtons
                    action={moveCriterion}
                    fields={{ hackathonId: h.id, id: c.id }}
                    first={i === 0}
                    last={i === criteria.length - 1}
                    what={c.name}
                  />
                }
              >
                <ActionForm action={updateCriterion}>
                  <input type="hidden" name="hackathonId" value={h.id} />
                  <input type="hidden" name="id" value={c.id} />
                  <Field label="Názov" name="name" id={`name-${c.id}`}>
                    <Input id={`name-${c.id}`} name="name" defaultValue={c.name} />
                  </Field>
                  <Field label="Popis pre porotu" name="description" id={`description-${c.id}`}>
                    <Input id={`description-${c.id}`} name="description" defaultValue={c.description ?? ""} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Váha" name="weight" id={`weight-${c.id}`}>
                      <Input
                        id={`weight-${c.id}`}
                        name="weight"
                        type="number"
                        min={1}
                        max={100}
                        defaultValue={c.weight}
                      />
                    </Field>
                    <Field label="Max. body" name="maxScore" id={`max-${c.id}`} hint="Zmena neprepočíta už dané body.">
                      <Input
                        id={`max-${c.id}`}
                        name="maxScore"
                        type="number"
                        min={1}
                        max={100}
                        defaultValue={c.maxScore}
                      />
                    </Field>
                  </div>
                </ActionForm>
                <div className="mt-3">
                  <DeleteButton action={deleteCriterion} hackathonId={h.id} id={c.id} what={`kritérium ${c.name}`} />
                </div>
              </EditRow>
            ))}
            {criteria.length === 0 && <p className="text-sm text-muted-foreground">Zatiaľ žiadne kritériá.</p>}
            <ActionForm action={addCriterion} submitLabel="Pridať kritérium" resetOnSuccess variant="outline">
              <input type="hidden" name="hackathonId" value={h.id} />
              <Field label="Názov" name="name" id="crit-name">
                <Input id="crit-name" name="name" placeholder="Inovatívnosť" />
              </Field>
              <Field label="Popis pre porotu" name="description" id="crit-description">
                <Input id="crit-description" name="description" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Váha" name="weight" hint="Relatívna, napr. 30." id="crit-weight">
                  <Input id="crit-weight" name="weight" type="number" min={1} max={100} defaultValue={25} />
                </Field>
                <Field label="Max. body" name="maxScore" id="crit-max">
                  <Input id="crit-max" name="maxScore" type="number" min={1} max={100} defaultValue={10} />
                </Field>
              </div>
            </ActionForm>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader>
            <CardTitle>Porota</CardTitle>
            <CardDescription>
              Porotca sa musí najprv raz prihlásiť. Organizátori môžu hodnotiť aj bez priradenia.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {judges.map((j) => (
              <div key={j.id} className="flex items-center justify-between gap-2">
                <span className="flex flex-col">
                  <span className="font-semibold">{j.fullName ?? j.email}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {j.categoryName ?? "všetky kategórie"} · ohodnotené {j.scoredProjects}/{ranking.rows.length}
                  </span>
                  {j.conflictTeams.length > 0 && (
                    <span className="text-sm text-muted-foreground">
                      Konflikt záujmov: {j.conflictTeams.join(", ")}
                    </span>
                  )}
                </span>
                <DeleteButton
                  action={removeJudge}
                  hackathonId={h.id}
                  id={j.id}
                  what={`porotcu ${j.fullName ?? j.email}${j.scoredProjects > 0 ? " (zmažú sa aj jeho body)" : ""}`}
                />
              </div>
            ))}
            {judges.length === 0 && <p className="text-sm text-muted-foreground">Zatiaľ žiadni porotcovia.</p>}
            <ActionForm action={assignJudge} submitLabel="Pridať porotcu" resetOnSuccess variant="outline">
              <input type="hidden" name="hackathonId" value={h.id} />
              <Field label="E-mail porotcu" name="email" id="judge-email">
                <Input id="judge-email" name="email" type="email" placeholder="porotca@firma.sk" />
              </Field>
              <Field label="Kategória" name="categoryId" id="judge-category">
                <NativeSelect id="judge-category" name="categoryId" defaultValue="">
                  <option value="">Všetky kategórie</option>
                  {content.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </ActionForm>
          </CardContent>
        </Card>
      </div>

      <Card className="glass">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex max-w-2xl flex-col gap-1.5">
              <CardTitle>AI zhrnutia projektov</CardTitle>
              <CardDescription>
                Krátky prehľad každého odovzdaného projektu pre porotu a galériu, napísaný z údajov tímu. Body neudeľuje
                a nehodnotí.{" "}
                {ai.ai
                  ? "Generuje model Claude."
                  : ai.demo
                    ? "Demo režim bez ANTHROPIC_API_KEY: vytvoria sa ukážkové zhrnutia z textu tímu, označené ako ukážka."
                    : "Vypnuté: chýba ANTHROPIC_API_KEY."}
              </CardDescription>
              <p className="text-sm tabular-nums" aria-live="polite">
                Zhrnutie má {aiStatus.withSummary} z {aiStatus.submitted} odovzdaných projektov.
              </p>
            </div>
            {(ai.ai || ai.demo) && aiStatus.submitted > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {aiMissing > 0 && (
                  <ActionForm
                    action={generateAiSummaries}
                    submitLabel={`Vygenerovať chýbajúce (${aiMissing})`}
                    size="sm"
                  >
                    <input type="hidden" name="hackathonId" value={h.id} />
                    <input type="hidden" name="mode" value="missing" />
                  </ActionForm>
                )}
                {aiStatus.withSummary > 0 && (
                  <ActionForm
                    action={generateAiSummaries}
                    submitLabel="Pregenerovať všetky"
                    variant="outline"
                    size="sm"
                    confirm={`Prepísať všetkých ${aiStatus.submitted} zhrnutí novými?`}
                  >
                    <input type="hidden" name="hackathonId" value={h.id} />
                    <input type="hidden" name="mode" value="all" />
                  </ActionForm>
                )}
              </div>
            )}
          </div>
        </CardHeader>
      </Card>

      <Card className="glass">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <CardTitle>Priebežné poradie</CardTitle>
              <CardDescription>
                {published
                  ? "Výsledky sú zverejnené. Opätovné zverejnenie prepíše poradie podľa aktuálnych hodnotení."
                  : canPublish
                    ? "Zverejnením sa poradie zobrazí na stránke výsledkov a hackathon sa ukončí."
                    : "Zverejniť sa dá vo fáze „Hodnotí sa“. Stav prepneš na karte Prehľad."}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <a href={`/admin/hackathons/${h.id}/export`} download>
                  Export CSV
                </a>
              </Button>
              {published && (
                <ActionForm
                  action={unpublishResults}
                  submitLabel="Skryť výsledky"
                  variant="ghost"
                  size="sm"
                  confirm="Skryť zverejnené výsledky?"
                >
                  <input type="hidden" name="hackathonId" value={h.id} />
                </ActionForm>
              )}
              {canPublish && ranking.rows.length > 0 && (
                <ActionForm
                  action={publishResults}
                  submitLabel={published ? "Zverejniť znova" : "Zverejniť výsledky"}
                  size="sm"
                  confirm={
                    unscored > 0
                      ? `${unscored} ${unscored === 1 ? "projekt ešte nemá" : unscored < 5 ? "projekty ešte nemajú" : "projektov ešte nemá"} žiadne hodnotenie, vo výsledkoch to bude 0 bodov. Zverejniť aj tak?`
                      : "Zverejniť poradie pre všetkých? Účastníkom príde e-mail."
                  }
                >
                  <input type="hidden" name="hackathonId" value={h.id} />
                </ActionForm>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {ranking.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Zatiaľ žiadne odovzdané projekty.</p>
          ) : (
            <ScrollRegion label="Poradie projektov">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border type-label text-muted-foreground">
                    <th scope="col" className="w-10 px-2 py-2">
                      #
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Tím · projekt
                    </th>
                    {criteria.map((c) => (
                      <th key={c.id} scope="col" className="px-2 py-2 text-right">
                        {c.name}
                      </th>
                    ))}
                    <th scope="col" className="px-2 py-2 text-right">
                      Porotcov
                    </th>
                    <th scope="col" className="px-2 py-2 text-right">
                      Spolu
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.rows.map((r) => (
                    <tr key={r.submissionId} className="border-b border-border">
                      <td className="px-2 py-3 font-semibold tabular-nums">{r.rank}.</td>
                      <th scope="row" className="px-2 py-3 font-normal">
                        <span className="font-semibold">{r.teamName}</span>{" "}
                        {r.projectTitle !== r.teamName && (
                          <span className="text-muted-foreground">· {r.projectTitle}</span>
                        )}
                      </th>
                      {criteria.map((c) => (
                        <td key={c.id} className="px-2 py-3 text-right tabular-nums">
                          {formatScore(r.byCriterion[c.id] ?? 0)}
                        </td>
                      ))}
                      <td
                        className={
                          r.judgeCount === 0
                            ? "px-2 py-3 text-right text-warning tabular-nums"
                            : "px-2 py-3 text-right tabular-nums"
                        }
                      >
                        {r.judgeCount}
                      </td>
                      <td className="px-2 py-3 text-right font-semibold tabular-nums">{formatScore(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
