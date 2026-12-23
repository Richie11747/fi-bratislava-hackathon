import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, FieldError } from "@/components/features/action-form";
import { ConsentFields } from "@/components/features/consent-fields";
import { DawnCountdown } from "@/components/features/dawn-countdown";
import { PrizePending } from "@/components/features/prize-pending";
import { Arrow, Check, SectionTitle, SetupNotice, StatusBadge } from "@/components/features/hackathon-bits";
import { SiteShell } from "@/components/layout/site-shell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/native-select";
import { registerForHackathon, withdrawRegistration } from "@/lib/actions/registration";
import { mayCompete } from "@/lib/auth/hackathon-access";
import {
  getHackathonBySlug,
  getHackathonContent,
  getHackathonStats,
  getRegistration,
} from "@/lib/db/queries/hackathons";
import { listCriteria } from "@/lib/db/queries/results";
import { getMembership } from "@/lib/db/queries/teams";
import { isDatabaseConfigured } from "@/lib/env";
import { eventPath } from "@/lib/hackathon/event-path";
import { loadPublicHackathon } from "@/lib/hackathon/page-context";
import { extraPrize } from "@/lib/hackathon/prize";
import { canRegisterNow, registrationOnHold } from "@/lib/hackathon/launch";
import { nextMilestone } from "@/lib/hackathon/rules";
import { organizerOf } from "@/lib/legal";
import { formatDate, formatDateTime, formatWeekdayTime, TZ_LABEL } from "@/lib/time";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const h = isDatabaseConfigured() ? await getHackathonBySlug((await params).slug) : null;
  return h ? { title: h.title, description: h.tagline ?? undefined } : { title: "Hackathon" };
}

/** Opens in a new tab, so a half-filled registration stays where it is. */
function LegalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-semibold text-foreground underline underline-offset-4"
    >
      {children}
    </a>
  );
}

export default async function HackathonPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ needs?: string }>;
}) {
  if (!isDatabaseConfigured())
    return (
      <SiteShell>
        <SetupNotice />
      </SiteShell>
    );
  const { slug } = await params;
  const { needs } = await searchParams;
  const { h, user } = await loadPublicHackathon(slug);

  const [content, stats, registration, membership, canCompete, criteria] = await Promise.all([
    getHackathonContent(h.id),
    getHackathonStats(h.id),
    user ? getRegistration(h.id, user.id) : null,
    user ? getMembership(h.id, user.id) : null,
    user ? mayCompete(user, h.id) : true,
    listCriteria(h.id),
  ]);
  const totalWeight = criteria.reduce((a, c) => a + c.weight, 0) || 1;
  const organizer = organizerOf(h);
  const registered = registration?.status === "approved";
  const milestone = nextMilestone(h);
  const path = `/hackathons/${h.slug}`;

  return (
    <SiteShell wide>
      <div className="flex flex-col gap-16">
        {/* ---------- hero ---------- */}
        <section className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-end">
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-4">
              <StatusBadge status={h.status} />
              <span className="text-sm text-muted-foreground tabular-nums">
                {formatDate(h.startsAt)} – {formatDate(h.endsAt)} · online
              </span>
            </div>
            <h1 className="type-display text-[clamp(2.5rem,6.2vw,4.75rem)] leading-[0.94]">{h.title}</h1>
            {h.kind === "hosted" && h.hostName && <p className="text-lg font-semibold">Hostí {h.hostName}</p>}
            {h.tagline && <p className="max-w-2xl text-xl leading-normal text-muted-foreground">{h.tagline}</p>}
            {h.status === "registration" && !registration && (
              <Button asChild size="lg" className="w-fit lg:hidden">
                <a href="#ucast">
                  Zapoj sa <Arrow className="size-5" />
                </a>
              </Button>
            )}
            <dl className="grid max-w-xl grid-cols-3 border-t border-border pt-4">
              {(
                [
                  ["Registrovaní", stats.registered],
                  ["Tímy", stats.teamCount],
                  ["Projekty", stats.submitted],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex flex-col gap-1">
                  <dt className="type-label text-muted-foreground">{label}</dt>
                  <dd className="type-display text-4xl">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="flex items-center justify-center">
            <DawnCountdown
              target={milestone?.at.toISOString() ?? null}
              from={(h.registrationOpensAt ?? h.createdAt).toISOString()}
              label={milestone ? milestone.label : "Ukončené"}
              description={milestone ? `Odpočet: ${milestone.label}` : "Hackathon skončil"}
              className="max-w-[320px]"
            />
          </div>
        </section>

        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex min-w-0 flex-col gap-14">
            {h.description && (
              <section className="flex flex-col gap-4">
                <SectionTitle>Čo budeme stavať</SectionTitle>
                <p className="max-w-prose text-lg leading-relaxed whitespace-pre-line text-muted-foreground">
                  {h.description}
                </p>
              </section>
            )}

            {content.categories.length > 0 && (
              <section id="kategorie" className="flex scroll-mt-8 flex-col gap-4">
                <SectionTitle>Kategórie</SectionTitle>
                <ul className="border-t border-border">
                  {content.categories.map((c, i) => (
                    <li
                      key={c.id}
                      className="grid gap-1.5 border-b border-border px-1 py-5 sm:grid-cols-[56px_minmax(0,1fr)_auto] sm:gap-4"
                    >
                      <span className="text-sm font-semibold text-spark tabular-nums">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="flex flex-col gap-1">
                        <span className="text-xl font-semibold">{c.name}</span>
                        {c.description && <span className="text-muted-foreground">{c.description}</span>}
                      </span>
                      {extraPrize(c.prize, h.mainPrize) && (
                        <span className="h-fit w-fit rounded-full border border-input px-2.5 py-1 text-xs font-semibold tabular-nums">
                          {extraPrize(c.prize, h.mainPrize)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {content.schedule.length > 0 && (
              <section className="flex flex-col gap-4">
                <SectionTitle>Program</SectionTitle>
                <p className="type-label text-muted-foreground">Časy: {TZ_LABEL}</p>
                <ol className="border-t border-border">
                  {content.schedule.map((s) => (
                    <li
                      key={s.id}
                      className="grid grid-cols-[110px_minmax(0,1fr)] gap-4 border-b border-border px-1 py-4"
                    >
                      <span className="text-sm leading-6 text-muted-foreground tabular-nums">
                        {formatWeekdayTime(s.startsAt)}
                      </span>
                      <span className="flex flex-col gap-1">
                        <span className="font-semibold">{s.title}</span>
                        {s.description && <span className="text-sm text-muted-foreground">{s.description}</span>}
                        {s.streamUrl && (
                          <a
                            href={s.streamUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="w-fit text-sm font-semibold underline underline-offset-4"
                          >
                            Pripojiť sa na stream
                          </a>
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {criteria.length > 0 && (
              <section className="flex flex-col gap-4">
                <SectionTitle>Podľa čoho hodnotí porota</SectionTitle>
                <ul className="border-t border-border">
                  {criteria.map((c) => (
                    <li
                      key={c.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-b border-border px-1 py-4"
                    >
                      <span className="text-lg font-semibold">{c.name}</span>
                      <span className="font-semibold text-spark tabular-nums">
                        {Math.round((c.weight / totalWeight) * 100)} %
                      </span>
                      {c.description && <span className="text-muted-foreground">{c.description}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {h.rules && (
              <section className="flex flex-col gap-4">
                <SectionTitle>Pravidlá súťaže</SectionTitle>
                <div className="rounded-2xl border border-border bg-card p-6 leading-relaxed whitespace-pre-line text-muted-foreground">
                  {h.rules}
                </div>
                <Link
                  href={`/sutazne-podmienky?hackathon=${h.slug}`}
                  className="self-start link-underline font-semibold"
                >
                  Celé súťažné podmienky
                </Link>
              </section>
            )}
          </div>

          <aside className="flex flex-col gap-6 lg:sticky lg:top-6 lg:self-start">
            <section id="ucast" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
              <span className="type-label text-muted-foreground">Účasť</span>
              <p className="-mt-2 text-sm text-muted-foreground">
                Tím {h.minTeamSize}–{h.maxTeamSize} ľudí
                {h.registrationClosesAt && <> · registrácia do {formatDateTime(h.registrationClosesAt)}</>}
              </p>
              {needs === "registration" && !registered && (
                <p className="rounded-xl border border-warning/50 px-4 py-3 text-sm font-semibold">
                  Najprv sa zaregistruj na hackathon.
                </p>
              )}
              {!user ? (
                <Button asChild size="lg" className="">
                  <Link href={`/login?next=${encodeURIComponent(path)}`}>
                    Prihlás sa a zapoj sa <Arrow className="size-5" />
                  </Link>
                </Button>
              ) : registered ? (
                <>
                  <p className="flex items-center gap-2 rounded-xl bg-spark-soft px-3 py-2 text-sm font-semibold text-spark-soft-foreground">
                    <Check /> Registrácia potvrdená
                  </p>
                  <Button asChild size="lg" className="">
                    <Link href={`${path}/lobby`}>
                      Vstúpiť do lobby <Arrow className="size-5" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={`${path}/team`}>{membership ? "Môj tím" : "Vytvoriť tím / pridať sa"}</Link>
                  </Button>
                  {!membership && (
                    <ActionForm
                      action={withdrawRegistration}
                      submitLabel="Zrušiť registráciu"
                      variant="ghost"
                      size="sm"
                      confirm="Naozaj zrušiť registráciu?"
                    >
                      <input type="hidden" name="hackathonId" value={h.id} />
                    </ActionForm>
                  )}
                </>
              ) : !canCompete ? (
                <p className="text-sm text-muted-foreground">
                  Na tomto hackathone si v porote, medzi mentormi alebo v organizácii, preto v ňom nesúťažíš.
                </p>
              ) : canRegisterNow(h) ? (
                <ActionForm action={registerForHackathon} submitLabel="Zaregistrovať sa" pendingLabel="Registrujem…">
                  <input type="hidden" name="hackathonId" value={h.id} />
                  <Checkbox
                    name="acceptRules"
                    label={
                      <>
                        Prečítal(a) som si{" "}
                        <LegalLink href={`/sutazne-podmienky?hackathon=${h.slug}`}>Súťažné podmienky</LegalLink> a{" "}
                        <LegalLink href="/kodex-spravania">Kódex správania</LegalLink> a súhlasím s nimi.
                      </>
                    }
                  />
                  <FieldError name="acceptRules" />
                  <Checkbox
                    name="acknowledgePrivacy"
                    label={
                      <>
                        Beriem na vedomie spracúvanie osobných údajov podľa{" "}
                        <LegalLink href="/ochrana-udajov">Zásad ochrany osobných údajov</LegalLink>.
                        {h.kind === "hosted" &&
                          ` Údaje z registrácie a profilu vidí aj hostiteľ ${h.hostName ?? "hackathonu"}.`}
                      </>
                    }
                  />
                  <FieldError name="acknowledgePrivacy" />
                  <Checkbox name="confirmAdult" label="Potvrdzujem, že mám aspoň 18 rokov." />
                  <FieldError name="confirmAdult" />
                  <fieldset className="flex flex-col gap-4 border-t border-border pt-4">
                    <legend className="pr-3 type-label text-muted-foreground">Dobrovoľné</legend>
                    <ConsentFields />
                    <p className="text-[13px] text-muted-foreground">Súhlas môžeš kedykoľvek odvolať v profile.</p>
                  </fieldset>
                </ActionForm>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {registrationOnHold(h)
                    ? "Registráciu otvoríme, keď budú potvrdené podmienky hackathonu."
                    : "Registrácia je momentálne zatvorená."}
                </p>
              )}
            </section>

            {h.mainPrize && (
              <section className="flex flex-col gap-2 rounded-2xl p-6 sunrise">
                <span className="text-sm font-semibold">Hlavná cena</span>
                <span className="type-display text-2xl leading-tight">{h.mainPrize}</span>
                {h.mainPrizeNote && <span className="text-[15px]">{h.mainPrizeNote}</span>}
                <PrizePending />
              </section>
            )}

            {h.kind === "hosted" && h.hostName && (
              <section
                aria-labelledby="hostitel"
                className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6"
              >
                <h2 id="hostitel" className="text-sm text-muted-foreground">
                  Hostiteľ
                </h2>
                <div className="flex items-center gap-4">
                  {h.hostImageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- address given by the host, any https server
                    <img
                      src={h.hostImageUrl}
                      alt=""
                      width={64}
                      height={64}
                      referrerPolicy="no-referrer"
                      className="size-16 shrink-0 object-cover"
                    />
                  )}
                  <span className="type-display text-2xl leading-tight">{h.hostName}</span>
                </div>
                {h.hostBio && <p className="text-[15px] whitespace-pre-line text-muted-foreground">{h.hostBio}</p>}
                {h.hostUrl && (
                  <a
                    href={h.hostUrl}
                    target="_blank"
                    rel="noreferrer nofollow"
                    className="w-fit font-semibold underline underline-offset-4"
                  >
                    Profil hostiteľa
                  </a>
                )}
              </section>
            )}

            {organizer.name && (
              <p className="text-[13px] text-muted-foreground">
                Organizátor:{" "}
                {[organizer.name, organizer.seat, organizer.ico && `IČO ${organizer.ico}`].filter(Boolean).join(", ")}
              </p>
            )}

            {h.status !== "draft" && (
              <Button asChild variant="outline">
                <Link href={eventPath(h.slug)}>Sledovať event</Link>
              </Button>
            )}
            {(h.status === "judging" || h.status === "finished") && (
              <Button asChild variant="outline">
                <Link href={`${path}/results`}>Výsledky</Link>
              </Button>
            )}
          </aside>
        </div>
      </div>
    </SiteShell>
  );
}
