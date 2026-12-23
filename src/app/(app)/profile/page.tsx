import type { Metadata } from "next";
import { AccountData } from "@/components/features/account-data";
import { ActionForm, Field } from "@/components/features/action-form";
import { MyConsents } from "@/components/features/consent-fields";
import { SectionTitle } from "@/components/features/hackathon-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { connectGithub, updateProfile } from "@/lib/actions/profile";
import { enabledProviders } from "@/lib/auth/providers";
import { ROLE_LABEL, safeNextPath } from "@/lib/auth/roles";
import { requireUser } from "@/lib/auth/session";

const GITHUB_NOTICE: Record<string, string> = {
  linked: "GitHub je prepojený. Pri tvojom mene sa ukáže ako overený.",
  error: "GitHub sa nepodarilo prepojiť. Skús to znova, alebo zadaj odkaz ručne.",
  unavailable: "Prepojenie GitHubu tu nie je dostupné. Zadaj odkaz ručne.",
};

export const metadata: Metadata = { title: "Profil" };

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string; next?: string; github?: string }>;
}) {
  const user = await requireUser("/profile");
  const { welcome, next, github } = await searchParams;
  const canLinkGithub = (await enabledProviders()).includes("github");
  const githubNotice = github ? GITHUB_NOTICE[github] : undefined;
  const p = user.profile;
  const isWelcome = welcome === "1";

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <div className="flex flex-col gap-3">
        <SectionTitle as="h1" eyebrow={isWelcome ? "Vitaj" : "Môj účet"}>
          {isWelcome ? "Predstav sa tímu" : "Profil"}
        </SectionTitle>
        <p className="text-lg text-muted-foreground">
          {isWelcome
            ? "Meno a zručnosti uvidia ostatní účastníci pri hľadaní tímu. Zaberie to minútu."
            : "Toto vidia ostatní účastníci pri hľadaní tímu. E-mail ostáva skrytý."}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4 text-sm">
        <span>
          <span className="text-muted-foreground">Tvoj účet: </span>
          <span className="font-semibold">{user.email}</span>
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">{ROLE_LABEL[p?.role ?? "participant"]}</span>
      </div>

      <ActionForm action={updateProfile} submitLabel={isWelcome ? "Uložiť a pokračovať" : "Uložiť profil"}>
        {next && <input type="hidden" name="next" value={safeNextPath(next)} />}
        <Field label="Meno a priezvisko" name="fullName">
          <Input id="fullName" name="fullName" autoComplete="name" defaultValue={p?.fullName ?? ""} required />
        </Field>
        <Field label="Zručnosti" name="skills" hint="Oddeľ čiarkou, napr. React, dizajn, pitch.">
          <Input id="skills" name="skills" defaultValue={p?.skills.join(", ") ?? ""} />
        </Field>
        <Field label="O mne" name="bio">
          <Textarea id="bio" name="bio" rows={3} defaultValue={p?.bio ?? ""} />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="GitHub"
            name="githubUrl"
            hint={
              p?.githubVerifiedAt ? "✓ Overený: prepojený s tvojím GitHub účtom." : "Meno alebo odkaz, napr. @janka."
            }
          >
            <Input id="githubUrl" name="githubUrl" placeholder="github.com/…" defaultValue={p?.githubUrl ?? ""} />
          </Field>
          <Field label="LinkedIn" name="linkedinUrl">
            <Input
              id="linkedinUrl"
              name="linkedinUrl"
              placeholder="linkedin.com/in/…"
              defaultValue={p?.linkedinUrl ?? ""}
            />
          </Field>
        </div>
        <Field label="Web alebo portfólio" name="websiteUrl" hint="Napr. osobný web, Behance, Dribbble.">
          <Input id="websiteUrl" name="websiteUrl" placeholder="https://…" defaultValue={p?.websiteUrl ?? ""} />
        </Field>
      </ActionForm>

      {(canLinkGithub || githubNotice) && (
        <section
          aria-labelledby="github-link"
          className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5"
        >
          <h2 id="github-link" className="font-semibold">
            Prepojiť GitHub
          </h2>
          {githubNotice && (
            <p role="status" className="text-sm font-semibold">
              {githubNotice}
            </p>
          )}
          {canLinkGithub && !p?.githubVerifiedAt && (
            <>
              <p className="text-sm text-muted-foreground">
                Prihlás sa na GitHub a tvoj účet sa pridá do profilu ako overený. Tímy a porota tak vidia, že je naozaj
                tvoj. Heslo ani prístup k repozitárom nedostaneme.
              </p>
              <form action={connectGithub}>
                <Button type="submit" variant="outline">
                  Prepojiť s GitHubom
                </Button>
              </form>
            </>
          )}
        </section>
      )}

      {!isWelcome && <MyConsents userId={user.id} />}
      {!isWelcome && <AccountData />}
    </div>
  );
}
