import type { Metadata } from "next";
import { PageIntro, SECTION } from "@/components/marketing/page-intro";
import { Reveal } from "@/components/marketing/reveal";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { FAQ_GROUPS } from "@/lib/marketing";

export const metadata: Metadata = {
  title: "Časté otázky",
  description: "Účasť, tímy, odovzdanie projektu, hodnotenie a ceny.",
};

export default function FaqPage() {
  return (
    <>
      <PageIntro title="Otázky" accent="a odpovede." lead="Chýba ti odpoveď? Napíš nám cez Kontakt." />
      <div className={`${SECTION} grid gap-14`}>
        {FAQ_GROUPS.map((g) => (
          <Reveal key={g.title}>
            <section
              aria-labelledby={`faq-${g.title}`}
              className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12"
            >
              <h2 id={`faq-${g.title}`} className="type-display text-h3">
                {g.title}
              </h2>
              <Accordion type="single" collapsible className="border-t border-border">
                {g.items.map(([q, a]) => (
                  <AccordionItem key={q} value={q}>
                    <AccordionTrigger>{q}</AccordionTrigger>
                    <AccordionContent>{a}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          </Reveal>
        ))}
      </div>
    </>
  );
}
