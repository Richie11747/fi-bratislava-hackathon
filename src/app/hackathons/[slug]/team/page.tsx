import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field, IntentButton } from "@/components/features/action-form";
import { Arrow, initials } from "@/components/features/hackathon-bits";
import { ProfileLinks } from "@/components/features/profile-links";
import { HackathonRoom } from "@/components/layout/hackathon-room";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox, NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { absoluteUrl } from "@/lib/actions/context";
import {
  createTeam,
  inviteByEmail,
  joinTeamByCode,
  leaveTeam,
  regenerateInviteCode,
  removeMember,
  respondToJoinRequest,
  updateTeam,
} from "@/lib/actions/teams";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { getUserTeam, listInvitesForEmail, listPendingJoinRequests } from "@/lib/db/queries/teams";
import { loadParticipantHackathon } from "@/lib/hackathon/page-context";
import { canManageTeams } from "@/lib/hackathon/rules";
import { cn } from "@/lib/utils";
import { counted } from "@/lib/format";

export const metadata: Metadata = { title: "Môj tím" };

const PANEL = "bg-card border-border flex flex-col gap-5 border p-6 rounded-2xl";

function PanelTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="type-display text-h4">{children}</h2>
      {aside}
    </div>
  );
}

export default async function TeamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { h, user } = await loadParticipantHackathon(slug, `/hackathons/${slug}/team`);
  const [mine, content] = await Promise.all([getUserTeam(h.id, user.id), getHackathonContent(h.id)]);
  const open = canManageTeams(h);

  const categorySelect = (defaultValue?: string | null) => (
    <NativeSelect id="categoryId" name="categoryId" defaultValue={defaultValue ?? ""}>
      <option value="">Zatiaľ nevybraná</option>
      {content.categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </NativeSelect>
  );

  const closedNotice = !open && (
    <p className="rounded-xl border border-warning/50 bg-card px-4 py-3 text-sm font-semibold">
      Zmeny v tímoch už nie sú povolené.
    </p>
  );

  if (!mine) {
    const invites = await listInvitesForEmail(h.id, user.email);
    return (
      <HackathonRoom h={h} user={user} current={null}>
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-2">
            <span className="type-label text-muted-foreground">Môj tím</span>
            <h1 className="type-display text-5xl leading-none">Nájdi si tím.</h1>
          </div>
          {closedNotice}

          {invites.length > 0 && (
            <section className="flex flex-col gap-3 rounded-2xl p-6 sunrise">
              <h2 className="type-display text-h4">Máš pozvánky</h2>
              {invites.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between gap-4 border-t border-ink/20 pt-3">
                  <span className="font-semibold">{inv.teamName}</span>
                  <ActionForm action={joinTeamByCode} submitLabel="Pridať sa" size="sm">
                    <input type="hidden" name="code" value={inv.inviteCode} />
                  </ActionForm>
                </div>
              ))}
            </section>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            <section className={PANEL}>
              <PanelTitle>Založ nový tím</PanelTitle>
              <p className="-mt-2 text-muted-foreground">Staneš sa lídrom a dostaneš kód na pozývanie.</p>
              <ActionForm action={createTeam} submitLabel="Vytvoriť tím">
                <input type="hidden" name="hackathonId" value={h.id} />
                <Field label="Názov tímu" name="name">
                  <Input id="name" name="name" required maxLength={60} />
                </Field>
                <Field label="Kategória" name="categoryId">
                  {categorySelect()}
                </Field>
                <Field label="O čom bude váš projekt? (voliteľné)" name="description">
                  <Textarea id="description" name="description" maxLength={500} />
                </Field>
              </ActionForm>
            </section>

            <div className="flex flex-col gap-6">
              <section className={PANEL}>
                <PanelTitle>Mám kód pozvánky</PanelTitle>
                <ActionForm action={joinTeamByCode} submitLabel="Pridať sa do tímu">
                  <Field label="Kód" name="code">
                    <Input id="code" name="code" required className="font-mono uppercase" placeholder="ABCD2345" />
                  </Field>
                </ActionForm>
              </section>
              <section className={PANEL}>
                <PanelTitle>Hľadám tím</PanelTitle>
                <p className="-mt-2 text-muted-foreground">Pozri tímy, ktoré hľadajú ľudí, a pošli žiadosť.</p>
                <Button asChild variant="outline" className="w-fit">
                  <Link href={`/hackathons/${slug}/teams`}>
                    Prehliadať tímy <Arrow className="size-4" />
                  </Link>
                </Button>
              </section>
            </div>
          </div>
        </div>
      </HackathonRoom>
    );
  }

  const { team, members, isLeader } = mine;
  const requests = isLeader ? await listPendingJoinRequests(team.id) : [];
  const full = members.length >= h.maxTeamSize;
  const category = content.categories.find((c) => c.id === team.categoryId);

  return (
    <HackathonRoom h={h} user={user} current={null}>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <span className="type-label text-muted-foreground">Môj tím{category ? ` · ${category.name}` : ""}</span>
          <h1 className="type-display text-[clamp(2.5rem,6vw,3.5rem)] leading-none">{team.name}</h1>
        </div>
        {closedNotice}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex flex-col gap-6">
            <section className={PANEL}>
              <PanelTitle
                aside={
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {members.length} / {h.maxTeamSize}
                  </span>
                }
              >
                Členovia
              </PanelTitle>
              <ul className="flex flex-col border-t border-border">
                {members.map((m) => (
                  <li key={m.userId} className="flex items-center gap-4 border-b border-border py-3">
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                        m.userId === user.id ? "bg-ember text-ink" : "bg-spark-soft text-spark-soft-foreground",
                      )}
                    >
                      {initials(m.fullName || m.email)}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {m.fullName || m.email}
                        {m.role === "leader" && <Badge variant="outline">Líder</Badge>}
                        {m.userId === user.id && <Badge variant="muted">Ty</Badge>}
                      </span>
                      {m.skills.length > 0 && (
                        <span className="text-xs text-muted-foreground tabular-nums">{m.skills.join(" · ")}</span>
                      )}
                      <ProfileLinks person={m} className="text-xs" />
                    </div>
                    {isLeader && m.userId !== user.id && open && (
                      <ActionForm
                        action={removeMember}
                        submitLabel="Odobrať"
                        variant="ghost"
                        size="sm"
                        confirm={`Odobrať ${m.fullName || m.email} z tímu?`}
                      >
                        <input type="hidden" name="teamId" value={team.id} />
                        <input type="hidden" name="userId" value={m.userId} />
                      </ActionForm>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            {isLeader && requests.length > 0 && (
              <section className={cn(PANEL, "border-spark")}>
                <PanelTitle aside={<Badge>{counted(requests.length, "nová", "nové", "nových")}</Badge>}>
                  Žiadosti o vstup
                </PanelTitle>
                {requests.map((r) => (
                  <div key={r.id} className="flex flex-col gap-2 border-t border-border pt-4">
                    <p className="font-semibold">{r.fullName || "Účastník"}</p>
                    {r.skills.length > 0 && (
                      <p className="text-xs text-muted-foreground tabular-nums">{r.skills.join(" · ")}</p>
                    )}
                    <ProfileLinks person={r} />
                    {r.message && <p className="text-sm text-muted-foreground">„{r.message}“</p>}
                    <ActionForm action={respondToJoinRequest} hideSubmit>
                      <input type="hidden" name="requestId" value={r.id} />
                      <div className="flex gap-2">
                        <IntentButton name="decision" value="accept" size="sm">
                          Prijať
                        </IntentButton>
                        <IntentButton name="decision" value="decline" variant="outline" size="sm">
                          Zamietnuť
                        </IntentButton>
                      </div>
                    </ActionForm>
                  </div>
                ))}
              </section>
            )}

            {isLeader && open && (
              <section className={PANEL}>
                <PanelTitle>Nastavenia tímu</PanelTitle>
                <ActionForm action={updateTeam}>
                  <input type="hidden" name="teamId" value={team.id} />
                  <Field label="Názov tímu" name="name">
                    <Input id="name" name="name" defaultValue={team.name} maxLength={60} />
                  </Field>
                  <Field label="Kategória" name="categoryId">
                    {categorySelect(team.categoryId)}
                  </Field>
                  <Field label="Popis nápadu" name="description">
                    <Textarea
                      id="description"
                      name="description"
                      defaultValue={team.description ?? ""}
                      maxLength={500}
                    />
                  </Field>
                  <Checkbox
                    name="lookingForMembers"
                    defaultChecked={team.lookingForMembers}
                    label="Hľadáme ďalších členov (tím sa zobrazí v zozname tímov)"
                  />
                </ActionForm>
              </section>
            )}
          </div>

          <aside className="flex flex-col gap-6">
            {open && !full && (
              <section className="flex flex-col gap-4 rounded-2xl p-6 sunrise">
                <span className="type-label text-muted-foreground">Pozvi spoluhráčov</span>
                <p className="text-sm text-muted-foreground">
                  Pošli kód alebo odkaz. Funguje pre registrovaných účastníkov.
                </p>
                <div className="flex flex-col gap-1">
                  <span className="font-mono text-3xl font-semibold">{team.inviteCode}</span>
                  <span className="text-xs break-all text-muted-foreground tabular-nums select-all">
                    {absoluteUrl(`/join/${team.inviteCode}`)}
                  </span>
                </div>
                {isLeader && (
                  <>
                    <ActionForm action={inviteByEmail} submitLabel="Poslať pozvánku" resetOnSuccess>
                      <input type="hidden" name="teamId" value={team.id} />
                      <Field label="E-mail" name="email">
                        <Input id="email" name="email" type="email" placeholder="kolega@email.sk" />
                      </Field>
                    </ActionForm>
                    <ActionForm
                      action={regenerateInviteCode}
                      submitLabel="Vygenerovať nový kód"
                      variant="ghost"
                      size="sm"
                      confirm="Starý kód prestane platiť. Pokračovať?"
                    >
                      <input type="hidden" name="teamId" value={team.id} />
                    </ActionForm>
                  </>
                )}
              </section>
            )}
            <Button asChild size="lg">
              <Link href={`/hackathons/${slug}/submit`}>
                Odovzdanie projektu <Arrow className="size-5" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/hackathons/${slug}/lobby`}>Späť do lobby</Link>
            </Button>
            {open && (
              <ActionForm
                action={leaveTeam}
                submitLabel="Opustiť tím"
                variant="destructive"
                size="sm"
                confirm={
                  members.length === 1
                    ? "Si posledný člen: tím aj jeho projekt sa zmažú. Pokračovať?"
                    : "Naozaj opustiť tím?"
                }
              >
                <input type="hidden" name="teamId" value={team.id} />
              </ActionForm>
            )}
          </aside>
        </div>
      </div>
    </HackathonRoom>
  );
}
