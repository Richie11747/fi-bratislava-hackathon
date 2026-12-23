import type { Metadata } from "next";
import { ActionForm, Field } from "@/components/features/action-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { setSubmissionsLocked } from "@/lib/actions/admin";
import { adminDeleteTeam, adminRemoveMember, adminRenameTeam } from "@/lib/actions/admin-manage";
import { listAllTeamMembers, listTeamSubmissions } from "@/lib/db/queries/admin";
import { AdminHackathonHeader, EditRow, loadAdminHackathon } from "../admin-bits";

export const metadata: Metadata = { title: "Tímy" };

function submissionLabel(t: { submissionId: string | null; submittedAt: Date | null; locked: boolean | null }) {
  if (!t.submissionId) return ["Bez projektu", "outline"] as const;
  if (t.locked) return ["Uzamknuté", "secondary"] as const;
  return t.submittedAt ? (["Odovzdané", "default"] as const) : (["Rozpracované", "outline"] as const);
}

export default async function AdminTeamsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await loadAdminHackathon(id);
  const [teams, members] = await Promise.all([listTeamSubmissions(h.id), listAllTeamMembers(h.id)]);

  return (
    <div className="flex flex-col gap-8">
      <AdminHackathonHeader h={h} current="teams" />

      <Card className="glass">
        <CardHeader>
          <CardTitle>Odovzdania</CardTitle>
          <CardDescription>
            Uzamknuté projekty tímy nemôžu meniť. Pri prechode z „Prebieha“ na hodnotenie sa uzamknú samy.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <ActionForm
            action={setSubmissionsLocked}
            submitLabel="Uzamknúť všetky odovzdania"
            variant="outline"
            size="sm"
          >
            <input type="hidden" name="hackathonId" value={h.id} />
            <input type="hidden" name="locked" value="true" />
          </ActionForm>
          <ActionForm action={setSubmissionsLocked} submitLabel="Odomknúť" variant="ghost" size="sm">
            <input type="hidden" name="hackathonId" value={h.id} />
            <input type="hidden" name="locked" value="false" />
          </ActionForm>
        </CardContent>
      </Card>

      <Card className="glass">
        <CardHeader>
          <CardTitle>Tímy ({teams.length})</CardTitle>
          <CardDescription>
            Premenovanie, odobratie člena (aj lídra, vedenie prevezme najdlhšie pôsobiaci člen) alebo zrušenie tímu.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {teams.length === 0 && <p className="text-sm text-muted-foreground">Zatiaľ žiadne tímy.</p>}
          {teams.map((t) => {
            const [label, variant] = submissionLabel(t);
            const teamMembers = members.filter((m) => m.teamId === t.teamId);
            return (
              <EditRow
                key={t.teamId}
                summary={
                  <>
                    <span className="font-semibold">{t.teamName}</span>{" "}
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {t.memberCount}/{h.maxTeamSize}
                      {t.categoryName && ` · ${t.categoryName}`}
                    </span>{" "}
                    <Badge variant={variant}>{label}</Badge>
                    <span className="block text-sm text-muted-foreground">
                      {teamMembers.map((m) => m.fullName ?? m.email).join(", ")}
                    </span>
                  </>
                }
              >
                <div className="flex flex-col gap-5">
                  <ActionForm action={adminRenameTeam} submitLabel="Premenovať" variant="outline" size="sm">
                    <input type="hidden" name="hackathonId" value={h.id} />
                    <input type="hidden" name="teamId" value={t.teamId} />
                    <Field label="Názov tímu" name="name" id={`team-name-${t.teamId}`}>
                      <Input id={`team-name-${t.teamId}`} name="name" defaultValue={t.teamName} />
                    </Field>
                  </ActionForm>

                  <div className="flex flex-col gap-2">
                    <h4 className="text-sm font-semibold">Členovia</h4>
                    <ul className="flex flex-col gap-1">
                      {teamMembers.map((m) => (
                        <li key={m.userId} className="flex items-center justify-between gap-2 text-sm">
                          <span className="min-w-0">
                            {m.fullName ?? m.email}
                            {m.role === "leader" && <span className="text-muted-foreground"> · líder</span>}
                            <span className="block truncate text-xs text-muted-foreground tabular-nums">{m.email}</span>
                          </span>
                          <ActionForm
                            action={adminRemoveMember}
                            submitLabel="Odobrať"
                            variant="ghost"
                            size="sm"
                            ariaLabel={`Odobrať ${m.fullName ?? m.email} z tímu ${t.teamName}`}
                            confirm={
                              teamMembers.length === 1
                                ? `${m.fullName ?? m.email} je posledný člen. Tím ${t.teamName} sa zruší aj s projektom. Pokračovať?`
                                : `Odobrať ${m.fullName ?? m.email} z tímu ${t.teamName}?`
                            }
                          >
                            <input type="hidden" name="hackathonId" value={h.id} />
                            <input type="hidden" name="teamId" value={t.teamId} />
                            <input type="hidden" name="userId" value={m.userId} />
                          </ActionForm>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <ActionForm
                    action={adminDeleteTeam}
                    submitLabel="Zrušiť tím"
                    variant="destructive"
                    size="sm"
                    confirm={`Natrvalo zrušiť tím ${t.teamName}? Zmaže sa aj jeho projekt a hodnotenia. Členovia ostanú registrovaní.`}
                  >
                    <input type="hidden" name="hackathonId" value={h.id} />
                    <input type="hidden" name="teamId" value={t.teamId} />
                  </ActionForm>
                </div>
              </EditRow>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
