import type { Metadata } from "next";
import Link from "next/link";
import { PrizePending } from "@/components/features/prize-pending";
import { Arrow } from "@/components/features/hackathon-bits";
import { H2, PageIntro, SECTION } from "@/components/marketing/page-intro";
import { Reveal } from "@/components/marketing/reveal";
import { Button } from "@/components/ui/button";
import { STEPS } from "@/lib/marketing";

export const metadata: Metadata = {
  title: "Ako to funguje",
  description: "Registrácia, tím, víkend stavania a hodnotenie porotou.",
};

export default function HowItWorksPage() {
  return (
    <>
      <PageIntro
        title="48 hodín."
        accent="Jeden produkt."
        lead="Štyri kroky od nápadu po výsledky. Všetko online a zadarmo."
      />

      <section className={SECTION} aria-labelledby="kroky">
        <h2 id="kroky" className="sr-only">
          Kroky
        </h2>
        <Reveal delay={120}>
          <ol className="border-t border-border">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="grid gap-3 border-b border-border py-8 md:grid-cols-[96px_minmax(0,0.8fr)_minmax(0,1.4fr)] md:gap-8"
              >
                <span className="type-display text-h3 text-spark">{i + 1}.</span>
                <span className="type-display text-h3">{s.title}</span>
                <span className="text-[17px] leading-relaxed text-muted-foreground">{s.long}</span>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      <section className="dark bg-background text-foreground" aria-labelledby="po-vikende">
        <div className={SECTION}>
          <h2 id="po-vikende" className={H2}>
            Víťaz ide ďalej
          </h2>
          <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
            Hlavná cena je miesto vo Founder Institute, globálnom akcelerátore pre firmy v úplnom začiatku. Podrobnosti
            sú v{" "}
            <Link href="/sutazne-podmienky" className="text-foreground underline underline-offset-4">
              súťažných podmienkach
            </Link>
            .
          </p>
          <div className="mt-4">
            <PrizePending />
          </div>
          <Button asChild size="lg" className="mt-10">
            <Link href="/#hackathon">
              Pozrieť hackathon <Arrow className="size-5" />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
