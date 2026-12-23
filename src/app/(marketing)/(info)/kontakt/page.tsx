import type { Metadata } from "next";
import { Arrow } from "@/components/features/hackathon-bits";
import { H2, PageIntro, SECTION } from "@/components/marketing/page-intro";
import { Reveal } from "@/components/marketing/reveal";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Kontakt",
  description: "Kontakt pre účastníkov, partnerov, porotcov a mentorov.",
};

const AUDIENCES = [
  {
    title: "Účastníci",
    text: "Registrácia, tímy, odovzdanie. Počas eventu odpovedáme v lobby.",
    subject: "Otázka k hackathonu",
  },
  {
    title: "Firmy a partneri",
    text: "Vaša výzva pre tímy, mentori alebo cena v kategórii.",
    subject: "Partnerstvo hackathonu",
  },
  {
    title: "Porotcovia a mentori",
    text: "Pár hodín pre tímy počas víkendu.",
    subject: "Porota a mentoring",
  },
] as const;

const PARTNER_VALUE = [
  ["Výzva od vás", "Tímy riešia váš skutočný problém."],
  ["Prístup k talentom", "Vidíte ľudí pri práci, nie životopis."],
  ["Viditeľnosť", "Na webe, v lobby a pri vyhlásení."],
] as const;

function mailto(subject: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}

export default function ContactPage() {
  return (
    <>
      <PageIntro title="Napíš" accent="nám." lead="Účastníkom, partnerom aj porotcom odpovedáme e-mailom." />

      <section className={SECTION} aria-label="Komu odpovedáme">
        <Reveal delay={120}>
          <ul className="grid border-t border-border md:grid-cols-3">
            {AUDIENCES.map((a) => (
              <li
                key={a.title}
                className="flex flex-col gap-3 border-b border-border py-7 md:border-r md:px-6 md:first:pl-0 md:last:border-r-0"
              >
                <h2 className="type-display text-h3">{a.title}</h2>
                <p className="leading-relaxed text-muted-foreground">{a.text}</p>
                {CONTACT_EMAIL && (
                  <a href={mailto(a.subject)} className="mt-auto self-start link-underline pt-2 font-semibold">
                    Napísať e-mail
                  </a>
                )}
              </li>
            ))}
          </ul>
        </Reveal>
        {CONTACT_EMAIL ? (
          <p className="mt-8 text-sm tabular-nums">
            <span className="text-muted-foreground">E-mail: </span>
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline underline-offset-4">
              {CONTACT_EMAIL}
            </a>
          </p>
        ) : (
          <p className="mt-8 text-muted-foreground">Kontaktný e-mail doplníme pred otvorením registrácie.</p>
        )}
      </section>

      <section className="dark bg-background text-foreground" aria-labelledby="partnerstvo">
        <div className={`${SECTION} grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-start`}>
          <div className="flex flex-col gap-5">
            <Reveal>
              <h2 id="partnerstvo" className={H2}>
                Staňte sa partnerom.
              </h2>
            </Reveal>
            {CONTACT_EMAIL && (
              <a
                href={mailto("Partnerstvo hackathonu")}
                className="mt-2 inline-flex items-center gap-3 self-start link-underline text-lg font-semibold"
              >
                Stať sa partnerom <Arrow className="size-5" />
              </a>
            )}
          </div>
          <Reveal delay={120}>
            <dl className="border-t border-border">
              {PARTNER_VALUE.map(([title, text]) => (
                <div
                  key={title}
                  className="grid gap-1 border-b border-border py-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-6"
                >
                  <dt className="font-semibold">{title}</dt>
                  <dd className="leading-relaxed text-muted-foreground">{text}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>
    </>
  );
}
