import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/features/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { setHackathonStatus } from "@/lib/actions/admin";
import { duplicateHackathon } from "@/lib/actions/admin-manage";
import { addHost, removeHost, requestReview, setHackathonKind } from "@/lib/actions/hosting";
import { isOrganizer } from "@/lib/auth/hackathon-access";
import { getSessionUser } from "@/lib/auth/session";
import { listHosts } from "@/lib/db/queries/hosting";
import { getSetupCounts } from "@/lib/db/queries/admin";
import { hackathonStatus } from "@/lib/db/schema";
import { STATUS_LABEL } from "@/lib/hackathon/rules";
import { NEXT_STEP, setupChecklist } from "@/lib/hackathon/setup-checklist";
import { missingHackathonFacts, missingLegalFacts } from "@/lib/legal";
import { formatDateTime, toLocalInputValue, TZ_LABEL } from "@/lib/time";
import { cn } from "@/lib/utils";
import { AdminHackathonHeader, DeleteButton, loadAdminHackathon } from "./admin-bits";

export const metadata: Metadata = { title: "Správa hackathonu" };

/** A year after this edition's start, at the same hour: a sensible default for the next one. */
function nextYearValue(d: Date | null) {
  if (!d) return undefined;
  const next = new Date(d);
  next.setFullYear(next.getFullYear() + 1);
  return toLocalInputValue(next);
}

export default async function AdminOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await loadAdminHackathon(id);
  const organizer = isOrganizer(await getSessionUser());
  const [counts, hosts] = await Promise.all([getSetupCounts(h.id), organizer ? listHosts(h.id) : []]);
  const checklist = setupChecklist({
    ...h,
    ...counts,
    legalMissing: organizer ? missingLegalFacts().length : null,
    factsMissing: missingHackathonFacts(h).length,
  });
  const hostDraft = !organizer && h.status === "draft";
  const open = checklist.filter((i) => !i.done).length;
  const base = `/admin/hackathons/${h.id}`;

  const dates = [
    ["Registrácia od", h.registrationOpensAt],
    ["Registrácia do", h.registrationClosesAt],
    ["Štart", h.startsAt],
    ["Deadline odovzdania", h.submissionDeadline],
    ["Koniec", h.endsAt],
  ] as const;

  return (
    <div className="flex flex-col gap-8">
      <AdminHackathonHeader h={h} current="overview" />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="glass">
          <CardHeader>
            <CardTitle>Fáza hackathonu</CardTitle>
            <CardDescription>
              {hostDraft
                ? "Hackathon je koncept a verejnosť ho nevidí. Keď je všetko vyplnené, pošli ho na schválenie. Registráciu otvoríme my."
                : NEXT_STEP[h.status]}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {h.status === "draft" && h.reviewRequestedAt && (
              <p className="mb-4 rounded-xl bg-spark-soft px-3.5 py-2.5 text-sm font-semibold text-spark-soft-foreground">
                Na schválenie poslané {formatDateTime(h.reviewRequestedAt)}.
              </p>
            )}
            {hostDraft ? (
              !h.reviewRequestedAt && (
                <ActionForm action={requestReview} submitLabel="Poslať na schválenie" pendingLabel="Odosielam…">
                  <input type="hidden" name="hackathonId" value={h.id} />
                </ActionForm>
              )
            ) : (
              <ActionForm action={setHackathonStatus} submitLabel="Zmeniť stav">
                <input type="hidden" name="hackathonId" value={h.id} />
                <Field label="Stav" name="status" hint="Prechod z „Prebieha“ ďalej uzamkne všetky odovzdania.">
                  <NativeSelect id="status" name="status" defaultValue={h.status}>
                    {hackathonStatus.enumValues
                      .filter((s) => organizer || s !== "draft")
                      .map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                  </NativeSelect>
                </Field>
              </ActionForm>
            )}
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader>
            <CardTitle>Pripravenosť</CardTitle>
            <CardDescription>{open === 0 ? "Všetko je nastavené." : `Ostáva doplniť: ${open}.`}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2">
              {checklist.map((item) => (
                <li key={item.label} className="flex items-center gap-3 text-[15px]">
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full text-sm font-semibold",
                      item.done ? "bg-spark-soft text-spark-soft-foreground" : "border border-input",
                    )}
                  >
                    {item.done ? "✓" : ""}
                  </span>
                  <span className="sr-only">{item.done ? "Hotové:" : "Chýba:"}</span>
                  {item.done || item.tab === "" ? (
                    <span className={cn(item.done && "text-muted-foreground")}>{item.label}</span>
                  ) : (
                    <Link href={`${base}${item.tab}`} className="link-underline font-semibold">
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader>
            <CardTitle>Termíny</CardTitle>
            <CardDescription>Časy: {TZ_LABEL}.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[15px]">
              {dates.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="tabular-nums">{value ? formatDateTime(value) : "nenastavené"}</dd>
                </div>
              ))}
            </dl>
            <Link href={`${base}/settings`} className="w-fit link-underline text-sm font-semibold">
              Zmeniť v Nastavení →
            </Link>
          </CardContent>
        </Card>

        {organizer && (
          <>
            <Card className="glass">
              <CardHeader>
                <CardTitle>Typ a hostitelia</CardTitle>
                <CardDescription>
                  Na úvode webu je iba hlavný event. Hostiteľ spravuje iba tento hackathon a nevie ho sám zverejniť.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <ActionForm action={setHackathonKind} submitLabel="Uložiť typ" variant="outline">
                  <input type="hidden" name="hackathonId" value={h.id} />
                  <Field label="Typ" name="kind">
                    <NativeSelect id="kind" name="kind" defaultValue={h.kind}>
                      <option value="main">Hlavný event</option>
                      <option value="hosted">Hostovaný</option>
                    </NativeSelect>
                  </Field>
                </ActionForm>
                {hosts.length > 0 && (
                  <ul className="flex flex-col divide-y divide-border border-y border-border">
                    {hosts.map((x) => (
                      <li key={x.id} className="flex items-center justify-between gap-3 py-2">
                        <span className="min-w-0 text-[15px] break-words">
                          {x.fullName ?? "Bez mena"}, {x.email}
                        </span>
                        <DeleteButton
                          action={removeHost}
                          hackathonId={h.id}
                          id={x.id}
                          what={`hostiteľa ${x.fullName ?? x.email}`}
                        />
                      </li>
                    ))}
                  </ul>
                )}
                <ActionForm action={addHost} submitLabel="Pridať hostiteľa" variant="outline" resetOnSuccess>
                  <input type="hidden" name="hackathonId" value={h.id} />
                  <Field label="E-mail hostiteľa" name="email" hint="Musí sa aspoň raz prihlásiť.">
                    <Input id="email" name="email" type="email" />
                  </Field>
                </ActionForm>
              </CardContent>
            </Card>

            <Card className="glass">
              <CardHeader>
                <CardTitle>Nový ročník</CardTitle>
                <CardDescription>
                  Skopíruje nastavenie, kategórie, kritériá a agendu do nového konceptu. Všetky termíny sa posunú podľa
                  nového štartu. Účastníci, tímy, projekty a oznamy sa nekopírujú.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ActionForm action={duplicateHackathon} submitLabel="Vytvoriť nový ročník" variant="outline">
                  <input type="hidden" name="hackathonId" value={h.id} />
                  <Field label="Názov nového ročníka" name="title" id="edition-title">
                    <Input id="edition-title" name="title" placeholder={`${h.title} 2027`} />
                  </Field>
                  <Field label="Štart nového ročníka" name="startsAt" id="edition-start">
                    <Input
                      id="edition-start"
                      name="startsAt"
                      type="datetime-local"
                      defaultValue={nextYearValue(h.startsAt)}
                    />
                  </Field>
                </ActionForm>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
