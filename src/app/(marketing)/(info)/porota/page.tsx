import type { Metadata } from "next";
import { H2, PageIntro, SECTION } from "@/components/marketing/page-intro";
import { Reveal } from "@/components/marketing/reveal";
import { listPublicPeople, type PublicPerson } from "@/lib/people";

export const metadata: Metadata = {
  title: "Porota a hodnotenie",
  description: "Kto hodnotí projekty, podľa akých kritérií a ako sa počíta výsledok.",
};

const JURY = [
  ["Biznis", "Je problém skutočný a dá sa na ňom postaviť firma?"],
  ["Produkt", "Dáva riešenie zmysel človeku, ktorý ho má používať?"],
  ["Technológia", "Funguje demo a čo je za ním?"],
] as const;

const PRINCIPLES = [
  ["Rovnaké kritériá pre všetkých", "Kritériá a váhy sú zverejnené vopred."],
  ["Nezávislé hodnotenie", "Každý porotca hodnotí sám. Výsledok je vážený priemer, 0 až 100 bodov."],
  ["Spätná väzba", "Každý tím vidí svoje body a komentáre poroty."],
] as const;

/** Named judges or mentors (lib/people.ts), or a note that they will be announced. */
function PeopleList({ title, people }: { title: string; people: PublicPerson[] }) {
  return (
    <div className="flex flex-col gap-4">
      <h3 className="type-label text-muted-foreground">{title}</h3>
      {people.length === 0 ? (
        <p className="border-t border-border pt-4 leading-relaxed text-muted-foreground">
          Mená zverejníme pred hackathonom.
        </p>
      ) : (
        <ul className="border-t border-border">
          {people.map((p) => (
            <li key={p.id} className="flex flex-col gap-0.5 border-b border-border py-4">
              <span className="text-lg font-semibold">{p.name}</span>
              <span className="text-muted-foreground">{[p.role, p.company].filter(Boolean).join(", ")}</span>
              {p.linkedinUrl && (
                <a
                  href={p.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-fit text-sm font-semibold underline underline-offset-4"
                >
                  LinkedIn
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default async function JuryPage() {
  const people = await listPublicPeople();

  return (
    <>
      <PageIntro title="Rozhodujú" accent="praktici." lead="Kritériá a váhy poznáš vopred, sú na stránke hackathonu." />

      <section className={SECTION} aria-labelledby="zlozenie">
        <Reveal>
          <h2 id="zlozenie" className={H2}>
            Tri pohľady na projekt
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <ul className="mt-10 grid border-t border-border md:grid-cols-3">
            {JURY.map(([title, text]) => (
              <li
                key={title}
                className="flex flex-col gap-3 border-b border-border py-7 md:border-r md:px-6 md:first:pl-0 md:last:border-r-0"
              >
                <span className="type-display text-h3">{title}</span>
                <span className="leading-relaxed text-muted-foreground">{text}</span>
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={160}>
          <div className="mt-14 grid gap-10 md:grid-cols-2">
            <PeopleList title="Porotcovia" people={people.judges} />
            <PeopleList title="Mentori" people={people.mentors} />
          </div>
        </Reveal>
      </section>

      <section className={SECTION} aria-labelledby="principy">
        <Reveal>
          <h2 id="principy" className={H2}>
            Pravidlá hodnotenia
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <dl className="mt-10 grid gap-8 md:grid-cols-3">
            {PRINCIPLES.map(([title, text]) => (
              <div key={title} className="flex flex-col gap-2 border-t border-border pt-5">
                <dt className="font-semibold">{title}</dt>
                <dd className="leading-relaxed text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </section>
    </>
  );
}
