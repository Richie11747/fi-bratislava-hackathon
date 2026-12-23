import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/features/action-form";
import { SectionTitle } from "@/components/features/hackathon-bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  addPublicPerson,
  deletePublicPerson,
  movePublicPerson,
  setUserRole,
  updatePublicPerson,
} from "@/lib/actions/admin-people";
import { requireRole } from "@/lib/auth/session";
import { ROLE_LABEL, roleChangeProblem } from "@/lib/auth/roles";
import { userRole } from "@/lib/db/schema";
import { listAccounts, listPublicPeople, type PublicPerson } from "@/lib/people";
import { formatDate } from "@/lib/time";
import { EditRow, MoveButtons } from "../hackathons/[id]/admin-bits";

export const metadata: Metadata = { title: "Ľudia a roly" };

const KIND_LABEL = { judge: "Porotcovia", mentor: "Mentori" } as const;

function PersonFields({ p, prefix }: { p?: PublicPerson; prefix: string }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Meno" name="name" id={`${prefix}-name`}>
          <Input id={`${prefix}-name`} name="name" defaultValue={p?.name} />
        </Field>
        <Field label="Čo robí" name="role" id={`${prefix}-role`}>
          <Input id={`${prefix}-role`} name="role" defaultValue={p?.role} placeholder="Partner, CTO, zakladateľka…" />
        </Field>
        <Field label="Firma (voliteľné)" name="company" id={`${prefix}-company`}>
          <Input id={`${prefix}-company`} name="company" defaultValue={p?.company ?? ""} />
        </Field>
        <Field label="LinkedIn (voliteľné)" name="linkedinUrl" id={`${prefix}-linkedin`}>
          <Input
            id={`${prefix}-linkedin`}
            name="linkedinUrl"
            defaultValue={p?.linkedinUrl ?? ""}
            placeholder="linkedin.com/in/…"
          />
        </Field>
      </div>
    </>
  );
}

export default async function AdminPeoplePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const actor = await requireRole("organizer"); // not only in the layout: Next can render a page without it
  const { q } = await searchParams;
  const [accounts, people] = await Promise.all([listAccounts(q), listPublicPeople()]);
  const me = { id: actor.id, role: actor.profile?.role };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Link href="/admin" className="text-xs text-muted-foreground tabular-nums">
          ← Admin
        </Link>
        <SectionTitle as="h1">Ľudia a roly</SectionTitle>
      </div>

      <Card className="glass">
        <CardHeader>
          <CardTitle>Porota a mentori na webe</CardTitle>
          <CardDescription>
            Zobrazia sa na stránke{" "}
            <Link href="/porota" className="link-underline">
              Porota a mentori
            </Link>
            . Pridaj iba ľudí, ktorí súhlasili so zverejnením mena. Účet v aplikácii (na hodnotenie alebo mentoring) sa
            nastavuje zvlášť nižšie a v hackathone.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-8 lg:grid-cols-2">
          {(["judge", "mentor"] as const).map((kind) => {
            const list = kind === "judge" ? people.judges : people.mentors;
            return (
              <section key={kind} className="flex flex-col gap-4" aria-labelledby={`people-${kind}`}>
                <h3 id={`people-${kind}`} className="type-label text-muted-foreground">
                  {KIND_LABEL[kind]} ({list.length})
                </h3>
                {list.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Zatiaľ nikto. Web píše „Mená zverejníme pred hackathonom“.
                  </p>
                )}
                {list.map((p, i) => (
                  <EditRow
                    key={p.id}
                    summary={
                      <>
                        <span className="font-semibold">{p.name}</span>
                        <span className="block text-sm text-muted-foreground">
                          {[p.role, p.company].filter(Boolean).join(", ")}
                        </span>
                      </>
                    }
                    actions={
                      <MoveButtons
                        action={movePublicPerson}
                        fields={{ id: p.id }}
                        first={i === 0}
                        last={i === list.length - 1}
                        what={p.name}
                      />
                    }
                  >
                    <ActionForm action={updatePublicPerson}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="kind" value={kind} />
                      <PersonFields p={p} prefix={p.id} />
                    </ActionForm>
                    <div className="mt-3">
                      <ActionForm
                        action={deletePublicPerson}
                        submitLabel="Odstrániť"
                        variant="ghost"
                        size="sm"
                        confirm={`Odstrániť ${p.name} zo stránky?`}
                      >
                        <input type="hidden" name="id" value={p.id} />
                      </ActionForm>
                    </div>
                  </EditRow>
                ))}
                <details className="border-t border-border pt-4">
                  <summary className="cursor-pointer font-semibold">
                    + Pridať {kind === "judge" ? "porotcu" : "mentora"}
                  </summary>
                  <ActionForm
                    action={addPublicPerson}
                    submitLabel="Pridať"
                    resetOnSuccess
                    variant="outline"
                    className="mt-4"
                  >
                    <input type="hidden" name="kind" value={kind} />
                    <PersonFields prefix={`new-${kind}`} />
                  </ActionForm>
                </details>
              </section>
            );
          })}
        </CardContent>
      </Card>

      <Card className="glass">
        <CardHeader>
          <CardTitle>Účty a roly</CardTitle>
          <CardDescription>
            Porotca vidí odovzdané projekty a hodnotí, mentor má termíny mentoringu, organizátor spravuje všetko.
            Porotcu do konkrétneho hackathonu priradíš v záložke Hodnotenie. Vlastnú rolu ani rolu iného organizátora
            meniť nemôžeš.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form role="search" className="flex flex-wrap items-end gap-2">
            <Field label="Hľadať podľa mena alebo e-mailu" name="q" className="min-w-60 flex-1">
              <Input id="q" name="q" type="search" defaultValue={q ?? ""} />
            </Field>
            <Button type="submit" variant="outline">
              Hľadať
            </Button>
          </form>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {accounts.total === accounts.shown
              ? `Účtov: ${accounts.total}`
              : `Zobrazených ${accounts.shown} z ${accounts.total}. Spresni hľadanie.`}
          </p>
          <ul className="flex flex-col divide-y divide-[var(--border)]">
            {accounts.rows.map((a) => {
              const blocked = roleChangeProblem(me, a, a.role);
              const name = a.fullName ?? a.email;
              return (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="font-semibold">{name}</span>{" "}
                    {a.role !== "participant" && <Badge variant="soft">{ROLE_LABEL[a.role]}</Badge>}
                    <span className="block truncate text-xs text-muted-foreground tabular-nums">
                      {a.email} · od {formatDate(a.createdAt)}
                    </span>
                  </span>
                  {blocked ? (
                    <span className="text-sm text-muted-foreground">{ROLE_LABEL[a.role]}</span>
                  ) : (
                    <ActionForm
                      action={setUserRole}
                      submitLabel="Uložiť rolu"
                      variant="outline"
                      size="sm"
                      className="flex-row items-center gap-2"
                    >
                      <input type="hidden" name="userId" value={a.id} />
                      <label htmlFor={`role-${a.id}`} className="sr-only">
                        Rola: {name}
                      </label>
                      <NativeSelect id={`role-${a.id}`} name="role" defaultValue={a.role} className="w-40">
                        {userRole.enumValues
                          .filter((r) => !roleChangeProblem(me, a, r))
                          .map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABEL[r]}
                            </option>
                          ))}
                      </NativeSelect>
                    </ActionForm>
                  )}
                </li>
              );
            })}
            {accounts.rows.length === 0 && <li className="py-3 text-sm text-muted-foreground">Nikto sa nenašiel.</li>}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
