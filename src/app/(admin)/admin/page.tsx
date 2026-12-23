import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/features/action-form";
import { SectionTitle, SetupNotice, StatusBadge } from "@/components/features/hackathon-bits";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createHackathon, runRetention } from "@/lib/actions/admin";
import { requireAdminArea } from "@/lib/auth/hackathon-access";
import { listAllHackathons } from "@/lib/db/queries/hackathons";
import { isDatabaseConfigured } from "@/lib/env";
import { LEGAL } from "@/lib/legal";
import { needsFinishing } from "@/lib/hackathon/retention";
import { planRetention } from "@/lib/retention";
import { formatDate } from "@/lib/time";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  if (!isDatabaseConfigured()) return <SetupNotice />;
  const { hackathonIds } = await requireAdminArea(); // not only in the layout: Next can render a page without it
  const organizer = hackathonIds === null;
  const [list, retention] = await Promise.all([listAllHackathons(hackathonIds), organizer ? planRetention() : null]);
  const { registrationMonths, prizeYears } = LEGAL.retention;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionTitle as="h1">{organizer ? "Správa hackathonov" : "Moje hackathony"}</SectionTitle>
        {organizer && (
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <Link href="/admin/people">Ľudia a roly</Link>
            </Button>
          </div>
        )}
      </div>

      <div className={cn("grid gap-6", organizer && "lg:grid-cols-[1fr_340px]")}>
        <Card className="glass">
          <CardHeader>
            <CardTitle>Hackathony</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col divide-y divide-[var(--border)]">
            {list.length === 0 && <p className="text-sm text-muted-foreground">Zatiaľ žiadny hackathon.</p>}
            {list.map((h) => (
              <Link
                key={h.id}
                href={`/admin/hackathons/${h.id}`}
                className="flex items-center justify-between gap-4 px-2 py-3 hover:bg-muted"
              >
                <div className="flex flex-col">
                  <span className="font-medium">{h.title}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    /{h.slug} · {formatDate(h.startsAt)}
                    {h.kind === "hosted" && ` · spravuje ${h.hostName ?? "?"}`}
                  </span>
                  {h.reviewRequestedAt && h.status === "draft" && (
                    <span className="text-sm font-semibold text-ember">Čaká na schválenie</span>
                  )}
                  {needsFinishing(h) && (
                    <span className="text-sm font-semibold text-ember">
                      Už sa skončil. Prepni ho na „Ukončený“, inak sa údaje účastníkov nezmažú načas.
                    </span>
                  )}
                </div>
                <StatusBadge status={h.status} />
              </Link>
            ))}
          </CardContent>
        </Card>

        {organizer && (
          <Card className="h-fit glass">
            <CardHeader>
              <CardTitle>Nový hackathon</CardTitle>
              <CardDescription>Vznikne ako koncept, verejný bude až po zmene stavu.</CardDescription>
            </CardHeader>
            <CardContent>
              <ActionForm action={createHackathon} submitLabel="Vytvoriť">
                <Field label="Názov" name="title">
                  <Input id="title" name="title" placeholder="FI Bratislava Hackathon 2027" />
                </Field>
                <Field label="URL (voliteľné)" name="slug" hint="Ak necháš prázdne, vytvorí sa z názvu.">
                  <Input id="slug" name="slug" placeholder="spring-2027" className="font-mono" />
                </Field>
              </ActionForm>
            </CardContent>
          </Card>
        )}
      </div>

      {retention && (
        <Card className="glass">
          <CardHeader>
            <CardTitle>Uchovávanie údajov</CardTitle>
            <CardDescription>
              Podľa zásad ochrany údajov sa {registrationMonths} mesiace po skončení hackathonu mažú registrácie (aj
              certifikáty) a tímy, ktoré nevyhrali. Víťazné tímy ostanú {prizeYears} rokov ako evidencia ceny. Na
              serveri to beží samo raz denne, tu to môžeš spustiť hneď.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {retention.items.length === 0 && retention.auditEntries === 0 && retention.applications === 0 ? (
              <p className="text-sm text-muted-foreground">Teraz nie je čo mazať.</p>
            ) : (
              <>
                <ul className="flex flex-col gap-1 text-sm">
                  {retention.items.map((i) => (
                    <li key={i.hackathonId}>
                      <span className="font-medium">{i.title}</span>: registrácie {i.registrations}, tímy {i.teams}
                      {i.stage === "all" && " (aj víťazné)"}
                    </li>
                  ))}
                  {retention.auditEntries > 0 && <li>Záznamy zásahov staršie ako rok: {retention.auditEntries}</li>}
                  {retention.applications > 0 && <li>Vybavené žiadosti hostiteľov: {retention.applications}</li>}
                </ul>
                <ActionForm
                  action={runRetention}
                  submitLabel="Zmazať staré údaje"
                  pendingLabel="Mažem…"
                  variant="destructive"
                  size="sm"
                  confirm="Natrvalo zmazať údaje po uplynutí lehoty? Certifikáty týchto registrácií prestanú fungovať."
                />
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
