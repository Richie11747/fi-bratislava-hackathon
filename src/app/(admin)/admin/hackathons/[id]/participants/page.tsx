import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/features/action-form";
import { ProfileLinks } from "@/components/features/profile-links";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { setRegistrationStatus } from "@/lib/actions/admin";
import { CONSENTS, offeredConsents } from "@/lib/consents";
import { listParticipants, listTeamSubmissions } from "@/lib/db/queries/admin";
import { getPitchDeckUrl } from "@/lib/storage";
import { formatDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { AdminHackathonHeader, loadAdminHackathon } from "../admin-bits";
import { ScrollRegion } from "@/components/ui/scroll-region";

export const metadata: Metadata = { title: "Účastníci a projekty" };

const STATUS: Record<string, { label: string; variant: "default" | "outline" | "muted" | "secondary" }> = {
  approved: { label: "Registrovaný", variant: "outline" },
  pending: { label: "Čaká", variant: "secondary" },
  rejected: { label: "Zamietnutý", variant: "muted" },
  withdrawn: { label: "Odhlásený", variant: "muted" },
};

const FILTERS = [
  ["all", "Všetci"],
  ["noteam", "Bez tímu"],
  ["team", "V tíme"],
  ["inactive", "Zamietnutí a odhlásení"],
] as const;

export default async function AdminParticipantsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ filter?: string }>;
}) {
  const { id } = await params;
  const { filter = "all" } = await searchParams;
  const h = await loadAdminHackathon(id);
  const [people, teams] = await Promise.all([listParticipants(h.id), listTeamSubmissions(h.id)]);
  const deckUrls = new Map(
    await Promise.all(
      teams
        .filter((t) => t.pitchDeckPath)
        .map(async (t) => [t.teamId, await getPitchDeckUrl(t.pitchDeckPath!).catch(() => null)] as const),
    ),
  );

  const active = (s: string) => s === "approved" || s === "pending";
  const shown = people.filter((p) =>
    filter === "noteam"
      ? active(p.status) && !p.teamName
      : filter === "team"
        ? active(p.status) && !!p.teamName
        : filter === "inactive"
          ? !active(p.status)
          : true,
  );
  const counts = {
    all: people.length,
    noteam: people.filter((p) => active(p.status) && !p.teamName).length,
    team: people.filter((p) => active(p.status) && !!p.teamName).length,
    inactive: people.filter((p) => !active(p.status)).length,
  };
  const submitted = teams.filter((t) => t.submittedAt).length;

  return (
    <div className="flex flex-col gap-8">
      <AdminHackathonHeader h={h} current="participants" />

      <Card className="glass">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <CardTitle>Projekty tímov</CardTitle>
              <CardDescription>
                {submitted} z {teams.length} tímov odovzdalo projekt.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {teams.length === 0 ? (
            <p className="text-sm text-muted-foreground">Zatiaľ žiadne tímy.</p>
          ) : (
            <ScrollRegion label="Projekty tímov">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border type-label text-muted-foreground">
                    <th scope="col" className="px-2 py-2">
                      Tím
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Projekt
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Stav
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Odkazy
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Odovzdané
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {teams.map((t) => {
                    const state = t.submittedAt
                      ? t.locked
                        ? "Uzamknuté"
                        : "Odovzdané"
                      : t.submissionId
                        ? "Koncept"
                        : "Nič";
                    const links = [
                      ["Repo", t.repoUrl],
                      ["Demo", t.demoUrl],
                      ["Video", t.videoUrl],
                      ["Deck", deckUrls.get(t.teamId) ?? null],
                    ].filter((l): l is [string, string] => !!l[1]);
                    return (
                      <tr key={t.teamId} className="border-b border-border align-top">
                        <th scope="row" className="px-2 py-3 font-normal">
                          <span className="font-semibold">{t.teamName}</span>
                          <span className="block text-xs text-muted-foreground tabular-nums">
                            {t.memberCount} čl. {t.categoryName ? `· ${t.categoryName}` : "· bez kategórie"}
                          </span>
                        </th>
                        <td className="px-2 py-3">{t.title ?? "—"}</td>
                        <td className="px-2 py-3">
                          <span
                            className={cn(
                              "font-semibold",
                              state === "Nič" && "text-destructive",
                              state === "Koncept" && "text-warning",
                              (state === "Odovzdané" || state === "Uzamknuté") && "text-success",
                            )}
                          >
                            {state}
                          </span>
                        </td>
                        <td className="px-2 py-3">
                          <span className="flex flex-wrap gap-x-3 gap-y-1">
                            {links.length === 0
                              ? "—"
                              : links.map(([label, href]) => (
                                  <a
                                    key={label}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="link-underline font-semibold"
                                  >
                                    {label} ↗
                                  </a>
                                ))}
                          </span>
                        </td>
                        <td className="px-2 py-3 text-xs text-muted-foreground tabular-nums">
                          {t.submittedAt ? formatDateTime(t.submittedAt) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </ScrollRegion>
          )}
        </CardContent>
      </Card>

      <Card className="glass">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <CardTitle>Účastníci</CardTitle>
              <CardDescription>
                Zamietnutý účastník stratí prístup k tímom a odovzdaniu tohto hackathonu. Kto nemá súhlas „Záznamy“,
                nesmie byť na zverejnenom zázname.
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <a href={`/admin/hackathons/${h.id}/participants/export`} download>
                Export kontaktov (CSV)
              </a>
            </Button>
          </div>
          <nav aria-label="Filter účastníkov" className="flex flex-wrap gap-2 pt-2">
            {FILTERS.map(([key, label]) => (
              <Link
                key={key}
                href={key === "all" ? "?" : `?filter=${key}`}
                aria-current={filter === key ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm font-semibold",
                  filter === key
                    ? "border-foreground bg-foreground text-background"
                    : "border-input hover:border-foreground",
                )}
              >
                {label} <span className="text-xs tabular-nums">{counts[key]}</span>
              </Link>
            ))}
          </nav>
        </CardHeader>
        <CardContent>
          {shown.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nikto v tomto filtri.</p>
          ) : (
            <ScrollRegion label="Účastníci">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border type-label text-muted-foreground">
                    <th scope="col" className="px-2 py-2">
                      Meno
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Tím
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Zručnosti
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Súhlasy
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Stav
                    </th>
                    <th scope="col" className="px-2 py-2">
                      <span className="sr-only">Akcie</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((p) => {
                    const st = STATUS[p.status] ?? STATUS.pending;
                    return (
                      <tr key={p.registrationId} className="border-b border-border align-top">
                        <th scope="row" className="px-2 py-3 font-normal">
                          <span className="font-semibold">{p.fullName ?? "—"}</span>
                          <span className="block text-xs text-muted-foreground tabular-nums">{p.email}</span>
                        </th>
                        <td className="px-2 py-3">
                          {p.teamName ? (
                            <>
                              {p.teamName}
                              {p.teamRole === "leader" && <span className="text-muted-foreground"> · líder</span>}
                            </>
                          ) : (
                            <span className="text-muted-foreground">bez tímu</span>
                          )}
                        </td>
                        <td className="px-2 py-3 text-muted-foreground">
                          {p.skills.join(", ") || "—"}
                          <ProfileLinks person={p} className="mt-1 text-xs text-foreground" />
                        </td>
                        <td className="px-2 py-3 text-muted-foreground">
                          {offeredConsents()
                            .filter((k) => p[CONSENTS[k].column])
                            .map((k) => CONSENTS[k].short)
                            .join(", ") || "žiadne"}
                        </td>
                        <td className="px-2 py-3">
                          <Badge variant={st.variant}>{st.label}</Badge>
                          <span className="block pt-1 text-xs text-muted-foreground tabular-nums">
                            {formatDateTime(p.registeredAt)}
                          </span>
                        </td>
                        <td className="px-2 py-3 text-right">
                          {p.status === "approved" || p.status === "pending" ? (
                            <ActionForm
                              action={setRegistrationStatus}
                              submitLabel="Zamietnuť"
                              variant="ghost"
                              size="sm"
                              confirm={`Zamietnuť registráciu: ${p.fullName ?? p.email}?`}
                            >
                              <input type="hidden" name="hackathonId" value={h.id} />
                              <input type="hidden" name="id" value={p.registrationId} />
                              <input type="hidden" name="status" value="rejected" />
                            </ActionForm>
                          ) : p.status === "rejected" ? (
                            <ActionForm action={setRegistrationStatus} submitLabel="Obnoviť" variant="ghost" size="sm">
                              <input type="hidden" name="hackathonId" value={h.id} />
                              <input type="hidden" name="id" value={p.registrationId} />
                              <input type="hidden" name="status" value="approved" />
                            </ActionForm>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </ScrollRegion>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
