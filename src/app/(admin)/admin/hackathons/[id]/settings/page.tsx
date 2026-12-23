import type { Metadata } from "next";
import { ActionForm, Field } from "@/components/features/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addCategory, deleteCategory, updateHackathon } from "@/lib/actions/admin";
import { moveCategory, updateCategory } from "@/lib/actions/admin-manage";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { SUBMISSION_ITEM_KEYS, SUBMISSION_ITEMS } from "@/lib/hackathon/submission-checklist";
import { toLocalInputValue } from "@/lib/time";
import { AdminHackathonHeader, DeleteButton, EditRow, MoveButtons, loadAdminHackathon } from "../admin-bits";

export const metadata: Metadata = { title: "Nastavenie hackathonu" };

type DateKey = "registrationOpensAt" | "registrationClosesAt" | "startsAt" | "submissionDeadline" | "endsAt";

export default async function AdminSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await loadAdminHackathon(id);
  const { categories } = await getHackathonContent(h.id);

  const dateField = (name: DateKey, label: string) => (
    <Field label={label} name={name}>
      <Input id={name} name={name} type="datetime-local" defaultValue={toLocalInputValue(h[name])} />
    </Field>
  );

  return (
    <div className="flex flex-col gap-8">
      <AdminHackathonHeader h={h} current="settings" />

      <Card className="glass">
        <CardHeader>
          <CardTitle>Základné údaje</CardTitle>
          <CardDescription>Časy sú v bratislavskom čase.</CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={updateHackathon}>
            <input type="hidden" name="hackathonId" value={h.id} />
            <Field label="Názov" name="title">
              <Input id="title" name="title" defaultValue={h.title} />
            </Field>
            <Field label="Podnadpis" name="tagline">
              <Input id="tagline" name="tagline" defaultValue={h.tagline ?? ""} />
            </Field>
            <Field label="Popis" name="description">
              <Textarea id="description" name="description" defaultValue={h.description ?? ""} rows={5} />
            </Field>
            <Field label="Pravidlá" name="rules">
              <Textarea id="rules" name="rules" defaultValue={h.rules ?? ""} rows={6} />
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Cover obrázok (URL)" name="coverUrl">
                <Input id="coverUrl" name="coverUrl" defaultValue={h.coverUrl ?? ""} />
              </Field>
              <Field label="Discord pozvánka" name="discordUrl" hint="Zobrazí sa v lobby a v event hube.">
                <Input
                  id="discordUrl"
                  name="discordUrl"
                  placeholder="https://discord.gg/…"
                  defaultValue={h.discordUrl ?? ""}
                />
              </Field>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {dateField("registrationOpensAt", "Registrácia od")}
              {dateField("registrationClosesAt", "Registrácia do")}
              {dateField("startsAt", "Štart")}
              {dateField("submissionDeadline", "Deadline odovzdania")}
              {dateField("endsAt", "Koniec")}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Min. veľkosť tímu" name="minTeamSize">
                <Input
                  id="minTeamSize"
                  name="minTeamSize"
                  type="number"
                  min={1}
                  max={20}
                  defaultValue={h.minTeamSize}
                />
              </Field>
              <Field label="Max. veľkosť tímu" name="maxTeamSize">
                <Input
                  id="maxTeamSize"
                  name="maxTeamSize"
                  type="number"
                  min={1}
                  max={20}
                  defaultValue={h.maxTeamSize}
                />
              </Field>
            </div>
            <fieldset className="flex flex-col gap-4 border-t border-border pt-5">
              <legend className="pr-3 type-display text-h4">Cena</legend>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Hlavná cena" name="mainPrize" hint="Bez ceny nechaj prázdne, na webe sa nezobrazí.">
                  <Input id="mainPrize" name="mainPrize" defaultValue={h.mainPrize ?? ""} />
                </Field>
                <Field label="Veta k cene" name="mainPrizeNote">
                  <Input id="mainPrizeNote" name="mainPrizeNote" defaultValue={h.mainPrizeNote ?? ""} />
                </Field>
              </div>
              <Field
                label="Podmienky ceny"
                name="prizeTerms"
                hint="Hodnota, pre koľko ľudí, kedy a ako ju víťaz dostane. Zobrazí sa v súťažných podmienkach."
              >
                <Textarea id="prizeTerms" name="prizeTerms" defaultValue={h.prizeTerms ?? ""} rows={4} />
              </Field>
            </fieldset>
            <fieldset className="flex flex-col gap-4 border-t border-border pt-5">
              <legend className="pr-3 type-display text-h4">Organizátor podľa zákona</legend>
              <p className="text-[15px] text-muted-foreground">
                Kto zodpovedá za súťaž a cenu. Bez mena, sídla a e-mailu sa hackathon nedá zverejniť.
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Meno alebo firma" name="organizerName">
                  <Input id="organizerName" name="organizerName" defaultValue={h.organizerName ?? ""} />
                </Field>
                <Field label="Sídlo alebo adresa" name="organizerSeat">
                  <Input id="organizerSeat" name="organizerSeat" defaultValue={h.organizerSeat ?? ""} />
                </Field>
                <Field label="Kontaktný e-mail" name="organizerEmail">
                  <Input id="organizerEmail" name="organizerEmail" type="email" defaultValue={h.organizerEmail ?? ""} />
                </Field>
                <Field label="IČO (ak je)" name="organizerIco">
                  <Input id="organizerIco" name="organizerIco" defaultValue={h.organizerIco ?? ""} />
                </Field>
              </div>
              <Field label="Zápis v registri (ak je)" name="organizerRegister">
                <Input id="organizerRegister" name="organizerRegister" defaultValue={h.organizerRegister ?? ""} />
              </Field>
            </fieldset>
            {h.kind === "hosted" && (
              <fieldset className="flex flex-col gap-4 border-t border-border pt-5">
                <legend className="pr-3 type-display text-h4">Hostiteľ na webe</legend>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Meno hostiteľa" name="hostName">
                    <Input id="hostName" name="hostName" defaultValue={h.hostName ?? ""} />
                  </Field>
                  <Field label="Profil alebo web" name="hostUrl">
                    <Input id="hostUrl" name="hostUrl" defaultValue={h.hostUrl ?? ""} />
                  </Field>
                </div>
                <Field label="Fotka alebo logo (URL)" name="hostImageUrl" hint="Štvorcový obrázok na https://">
                  <Input id="hostImageUrl" name="hostImageUrl" defaultValue={h.hostImageUrl ?? ""} />
                </Field>
                <Field label="O hostiteľovi" name="hostBio">
                  <Textarea id="hostBio" name="hostBio" defaultValue={h.hostBio ?? ""} rows={3} />
                </Field>
              </fieldset>
            )}
            <fieldset className="flex flex-col gap-3 border-t border-border pt-5">
              <legend className="pr-3 type-display text-h4">Čo musí tím odovzdať</legend>
              <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {SUBMISSION_ITEM_KEYS.map((key) => (
                  <label key={key} className="flex cursor-pointer items-center gap-2.5 text-[15px]">
                    <input
                      type="checkbox"
                      name="requiredItems"
                      value={key}
                      defaultChecked={h.requiredItems.includes(key)}
                      className="size-5 shrink-0 accent-spark"
                    />
                    {SUBMISSION_ITEMS[key].label}
                  </label>
                ))}
              </div>
              <p className="text-[13px] text-muted-foreground">
                Tím to uvidí ako zoznam pri odovzdaní. Ak nič nevyberieš, stačí repozitár alebo demo.
              </p>
            </fieldset>
          </ActionForm>
        </CardContent>
      </Card>

      <Card className="glass">
        <CardHeader>
          <CardTitle>Kategórie</CardTitle>
          <CardDescription>
            Tím si pri vytvorení vyberie jednu. Poradie je rovnaké ako na verejnej stránke.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {categories.length === 0 && <p className="text-sm text-muted-foreground">Zatiaľ žiadne kategórie.</p>}
          {categories.map((c, i) => (
            <EditRow
              key={c.id}
              summary={
                <>
                  <span className="font-semibold">
                    {c.icon} {c.name}
                  </span>
                  {c.prize && <span className="text-xs text-spark tabular-nums"> · {c.prize}</span>}
                  {c.description && <span className="block text-sm text-muted-foreground">{c.description}</span>}
                </>
              }
              actions={
                <MoveButtons
                  action={moveCategory}
                  fields={{ hackathonId: h.id, id: c.id }}
                  first={i === 0}
                  last={i === categories.length - 1}
                  what={c.name}
                />
              }
            >
              <ActionForm action={updateCategory}>
                <input type="hidden" name="hackathonId" value={h.id} />
                <input type="hidden" name="id" value={c.id} />
                <div className="grid grid-cols-[80px_1fr] gap-3">
                  <Field label="Ikona" name="icon" id={`icon-${c.id}`}>
                    <Input id={`icon-${c.id}`} name="icon" defaultValue={c.icon ?? ""} />
                  </Field>
                  <Field label="Názov" name="name" id={`name-${c.id}`}>
                    <Input id={`name-${c.id}`} name="name" defaultValue={c.name} />
                  </Field>
                </div>
                <Field label="Popis" name="description" id={`description-${c.id}`}>
                  <Textarea id={`description-${c.id}`} name="description" rows={2} defaultValue={c.description ?? ""} />
                </Field>
                <Field label="Cena" name="prize" id={`prize-${c.id}`}>
                  <Input id={`prize-${c.id}`} name="prize" defaultValue={c.prize ?? ""} />
                </Field>
              </ActionForm>
              <div className="mt-3">
                <DeleteButton action={deleteCategory} hackathonId={h.id} id={c.id} what={`kategóriu ${c.name}`} />
              </div>
            </EditRow>
          ))}
          <details className="border-t border-border pt-4">
            <summary className="cursor-pointer font-semibold">+ Pridať kategóriu</summary>
            <ActionForm
              action={addCategory}
              submitLabel="Pridať kategóriu"
              resetOnSuccess
              variant="outline"
              className="mt-4"
            >
              <input type="hidden" name="hackathonId" value={h.id} />
              <div className="grid grid-cols-[80px_1fr] gap-3">
                <Field label="Ikona" name="icon" id="new-icon">
                  <Input id="new-icon" name="icon" placeholder="🤖" />
                </Field>
                <Field label="Názov" name="name" id="cat-name">
                  <Input id="cat-name" name="name" />
                </Field>
              </div>
              <Field label="Popis" name="description" id="cat-description">
                <Input id="cat-description" name="description" />
              </Field>
              <Field label="Cena" name="prize" id="new-prize">
                <Input id="new-prize" name="prize" />
              </Field>
            </ActionForm>
          </details>
        </CardContent>
      </Card>
    </div>
  );
}
