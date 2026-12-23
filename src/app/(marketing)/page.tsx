import Link from "next/link";
import { PrizePending } from "@/components/features/prize-pending";
import { DawnScene } from "@/components/landing/landing-scene";
import { ProgressLine, TimeLeft } from "@/components/landing/live-clock";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import type { Hackathon } from "@/lib/db/schema";
import { canRegisterNow } from "@/lib/hackathon/launch";
import { loadMainEvent, STEPS } from "@/lib/marketing";
import { formatDate } from "@/lib/time";

const heading = "font-semibold tracking-[-0.035em]";
const H2 = `${heading} text-[40px] leading-none md:text-[56px]`;
const SECTION = "mx-auto w-full max-w-[1120px] px-[22px] pb-24 md:px-10 md:pb-36";
const quietLink = "inline-flex min-h-12 items-center underline-offset-4 hover:underline";

const STATUS_LINE: Record<Hackathon["status"], string> = {
  draft: "Pripravujeme",
  registration: "Najbližší hackathon",
  live: "Práve beží",
  judging: "Porota práve hodnotí",
  finished: "Posledný hackathon",
};

/** Until when the page counts down, and what it says about it. Null once there is nothing to wait for. */
function countdown(h: Hackathon): { to: Date; label: string; from: Date | null } | null {
  if (h.status === "live" && h.endsAt) return { to: h.endsAt, label: "do konca", from: h.startsAt };
  if (h.status !== "registration") return null;
  if (canRegisterNow(h) && h.registrationClosesAt)
    return { to: h.registrationClosesAt, label: "do konca registrácie", from: null };
  return h.startsAt ? { to: h.startsAt, label: "do začiatku", from: null } : null;
}

/** The one thing a visitor can do now. */
function mainAction(h: Hackathon | null): { href: string; label: string } {
  if (!h) return { href: "/login", label: "Prihlásiť sa" };
  const page = `/hackathons/${h.slug}`;
  if (canRegisterNow(h)) return { href: page, label: "Zapoj sa" };
  if (h.status === "finished") return { href: `${page}/results`, label: "Pozrieť výsledky" };
  return { href: page, label: "Pozrieť hackathon" };
}

/** Home page: the promise, the hackathon with its prize, categories and how it works. */
export default async function HomePage() {
  const h = await loadMainEvent();
  const categories = h ? (await getHackathonContent(h.id)).categories : [];
  const clock = h ? countdown(h) : null;
  const action = mainAction(h);

  return (
    <div className="relative flex min-h-dvh flex-col">
      <SiteHeader overlay />
      <main id="obsah" tabIndex={-1} className="flex-1 outline-none">
        <section aria-label="Úvod" className="lp-hero">
          <DawnScene />
          <div className="relative px-[22px] pt-[148px] text-center md:pt-[190px]">
            <p className="lp-in-1 mb-5 text-[15px] font-medium text-muted-foreground md:mb-7 md:text-[17px]">
              {BRAND.host}
            </p>
            <h1
              className={`${heading} mx-auto max-w-[1080px] text-[50px] leading-[1.04] md:text-[104px] md:leading-[1.02] md:tracking-[-0.05em]`}
            >
              <span className="lp-in-2 block">Vyhraj hackathon.</span>{" "}
              <span className="lp-in-2 block text-spark">Vstúp do Founder Institute.</span>
            </h1>
            <p className="lp-in-3 mx-auto mt-7 max-w-[640px] text-[17px] leading-normal text-muted-foreground md:mt-10 md:text-[21px]">
              Nájdi tím, za víkend postav prototyp a ukáž ho porote. Online, zadarmo, od 18 rokov.
            </p>
            <div className="lp-in-4 mt-7 flex flex-col items-center gap-1.5 md:mt-9 md:flex-row md:justify-center md:gap-7">
              <Button asChild size="lg">
                <Link href={action.href}>{action.label}</Link>
              </Button>
              <a href="#ako" className={quietLink}>
                Ako to funguje
              </a>
            </div>
          </div>
        </section>

        <section
          id="hackathon"
          aria-labelledby="hackathon-nadpis"
          className="mx-auto w-full max-w-[1120px] scroll-mt-6 px-[22px] pt-4 pb-24 md:px-10 md:pt-6 md:pb-36"
        >
          {h ? (
            <div className="lp-reveal grid gap-10 border-t border-border pt-8 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:gap-16 md:pt-12">
              <div className="min-w-0">
                <p className="mb-4 text-[15px] text-muted-foreground">{STATUS_LINE[h.status]}</p>
                <h2
                  id="hackathon-nadpis"
                  className={`${heading} mb-4 text-[40px] leading-none break-words md:text-[64px]`}
                >
                  {h.title}
                </h2>
                {h.tagline && (
                  <p className="mb-8 max-w-[520px] text-[17px] leading-normal text-muted-foreground md:text-[19px]">
                    {h.tagline}
                  </p>
                )}
                {h.mainPrize && (
                  <div className="flex flex-col gap-2 rounded-2xl p-6 sunrise md:p-8">
                    <p className="text-[15px] text-muted-foreground">Hlavná cena</p>
                    <p className={`${heading} text-[28px] leading-tight md:text-[36px]`}>{h.mainPrize}</p>
                    {h.mainPrizeNote && <p className="text-[15px] text-muted-foreground">{h.mainPrizeNote}</p>}
                    <PrizePending />
                  </div>
                )}
              </div>
              <div className="grid content-start gap-6 text-[15px] text-muted-foreground md:pt-10">
                {clock && (
                  <div>
                    <dl>
                      <dt>Zostáva {clock.label}</dt>
                      <dd className="mt-1 text-[40px] leading-none font-semibold tracking-[-0.035em] text-foreground tabular-nums md:text-[56px]">
                        <TimeLeft to={clock.to.toISOString()} fallback={formatDate(clock.to)} />
                      </dd>
                    </dl>
                    {clock.from && <ProgressLine from={clock.from.toISOString()} to={clock.to.toISOString()} />}
                  </div>
                )}
                <dl className="grid grid-cols-2 gap-6 border-t border-border pt-5">
                  <div>
                    <dt>Termín</dt>
                    <dd className="mt-1 text-foreground">
                      {h.startsAt ? `${formatDate(h.startsAt)} – ${formatDate(h.endsAt)}` : "Oznámime"}
                    </dd>
                  </div>
                  <div>
                    <dt>Tím</dt>
                    <dd className="mt-1 text-foreground">
                      {h.minTeamSize} až {h.maxTeamSize} ľudí
                    </dd>
                  </div>
                </dl>
                <Link href={`/hackathons/${h.slug}`} className="w-fit link-underline font-semibold text-foreground">
                  Program, pravidlá a kritériá
                </Link>
              </div>
            </div>
          ) : (
            <div className="border-y border-border py-16 md:py-24">
              <h2 id="hackathon-nadpis" className="mb-2 text-xl font-semibold">
                Hackathon pripravujeme.
              </h2>
              <p className="text-[15px] text-muted-foreground">Termín, cenu a registráciu zverejníme tu.</p>
            </div>
          )}
        </section>

        {h && categories.length > 0 && (
          <section aria-labelledby="kategorie-nadpis" className={SECTION}>
            <h2 id="kategorie-nadpis" className={`lp-reveal mb-10 md:mb-14 ${H2}`}>
              Vyber si kategóriu
            </h2>
            <ul className="border-b border-border">
              {categories.map((c) => (
                <li
                  key={c.id}
                  className="lp-reveal grid gap-2 border-t border-border py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:gap-12 md:py-8"
                >
                  <h3 className="text-[22px] font-semibold tracking-[-0.03em] md:text-[26px]">{c.name}</h3>
                  {c.description && <p className="leading-relaxed text-muted-foreground">{c.description}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section id="ako" aria-labelledby="ako-nadpis" className={`${SECTION} scroll-mt-10`}>
          <div className="lp-reveal mb-12 flex flex-col gap-4 md:mb-16 md:flex-row md:items-end md:justify-between">
            <h2 id="ako-nadpis" className={H2}>
              Jeden víkend. Štyri kroky.
            </h2>
            <Link
              href="/ako-to-funguje"
              className="inline-flex min-h-11 items-center text-[15px] underline underline-offset-4"
            >
              Podrobne, krok za krokom
            </Link>
          </div>
          <ol className="grid gap-8 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="lp-reveal-slow border-t border-border pt-5">
                <p className="mb-6 text-[15px] font-semibold text-spark tabular-nums md:mb-10">{i + 1}</p>
                <h3 className="mb-2 text-xl font-semibold tracking-[-0.02em]">{s.title}</h3>
                <p className="text-[15px] leading-normal text-muted-foreground">{s.short}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="zaver" className="dark bg-background text-foreground">
          <div className="lp-sunset px-[22px] py-24 md:px-10 md:py-36">
            <div className="lp-reveal mx-auto flex max-w-[1040px] flex-col items-start gap-8">
              <h2 id="zaver" className={`${heading} text-[48px] leading-[0.98] md:text-[88px]`}>
                Postav startup
                <br />
                za víkend.
              </h2>
              <Button asChild size="lg">
                <Link href={action.href}>{action.label}</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
