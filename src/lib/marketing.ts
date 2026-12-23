import "server-only";
import { FI_APPROVED } from "@/lib/brand";
import { listPublicHackathons } from "@/lib/db/queries/hackathons";
import type { Hackathon } from "@/lib/db/schema";
import { isDatabaseConfigured } from "@/lib/env";

/** Shared data and copy for the info and legal pages under (marketing). */

const byStart = (a: Hackathon, b: Hackathon) => +(a.startsAt ?? Infinity) - +(b.startsAt ?? Infinity);
const isOpen = (h: Hackathon) => h.status === "registration" || h.status === "live" || h.status === "judging";

/** The nearest open main event, else the last finished one. */
export async function loadMainEvent(): Promise<Hackathon | null> {
  if (!isDatabaseConfigured()) return null;
  const mains = (await listPublicHackathons()).filter((h) => h.kind === "main");
  return mains.filter(isOpen).sort(byStart)[0] ?? mains[0] ?? null;
}

export const STEPS = [
  {
    title: "Registrácia",
    short: "Prihlás sa e-mailom a zaregistruj sa na hackathon.",
    long: "Prihlásiš sa e-mailom, bez hesla. Krátky profil, podľa ktorého ťa nájdu tímy.",
  },
  {
    title: "Tím",
    short: "Založ tím, pozvi ľudí kódom alebo sa pridaj k tímu, ktorý hľadá posily.",
    long: "Vývoj, dizajn, produkt, biznis. Bez tímu sa pridáš k tomu, kto hľadá posily.",
  },
  {
    title: "Build",
    short: "Cez víkend postavíte funkčný prototyp. Oznamy a agenda sú naživo v lobby.",
    long: "Funkčný prototyp za víkend. Mentori na 30-minútové konzultácie.",
  },
  {
    title: "Pitch",
    short: "Odovzdáte projekt a porota ho oboduje. Výsledky aj spätnú väzbu vidíte na webe.",
    long: "Repozitár, demo alebo pitch deck podľa pravidiel hackathonu. Porota boduje podľa kritérií, ktoré poznáš vopred.",
  },
] as const;

export const FAQ_GROUPS = [
  {
    title: "Účasť",
    items: [
      [
        "Kto sa môže zapojiť?",
        "Každý od 18 rokov, kto chce postaviť produkt: vývojári, dizajnéri, produktoví ľudia aj biznis. Nepotrebuješ startup ani hotový nápad. Porotcovia, mentori a organizátori nesúťažia.",
      ],
      ["Koľko to stojí?", "Nič. Účet aj účasť sú zadarmo."],
      [
        "Musím byť celý víkend online?",
        "Nie. Dôležité body sú otvorenie, uzávierka odovzdania a finálové pitche. Zvyšok času si tím organizuje sám.",
      ],
    ],
  },
  {
    title: "Tímy",
    items: [
      [
        "Nemám tím. Čo teraz?",
        "Po registrácii otvor zoznam tímov a pošli žiadosť tímu, ktorý hľadá ľudí. Alebo založ vlastný tím a pozvi spoluhráčov kódom.",
      ],
      ["Koľko ľudí môže mať tím?", "Presný počet je v pravidlách na stránke hackathonu."],
      ["Môžem tím zmeniť?", "Áno, kým sa neuzavrie fáza tímov. Potom sa zloženie tímu zamkne."],
    ],
  },
  {
    title: "Odovzdanie",
    items: [
      [
        "Čo musíme odovzdať?",
        "Presný zoznam vidíš pri odovzdaní: čo je povinné, čo dobrovoľné a čo vám ešte chýba. Do uzávierky môžete projekt upravovať.",
      ],
      [
        "Môžeme použiť existujúci kód?",
        "Open-source knižnice, verejné API a nástroje AI áno. Nápad môžeš mať vopred, kód a dizajn musia vzniknúť počas hackathonu.",
      ],
      [
        "Komu patrí to, čo postavíme?",
        "Vám. Projekt patrí tímu, organizátor ani prevádzkovateľ webu k nemu nezískavajú vlastnícke práva.",
      ],
    ],
  },
  {
    title: "Hodnotenie a ceny",
    items: [
      [
        "Kto hodnotí projekty?",
        "Porota, ktorú zostaví organizátor hackathonu. Boduje podľa kritérií a váh, ktoré sú vopred na stránke hackathonu.",
      ],
      ["Uvidíme svoje hodnotenie?", "Áno. Po vyhlásení výsledkov vidí každý tím svoje body a komentáre poroty."],
      [
        "Čo získa víťaz?",
        `Miesto vo Founder Institute.${FI_APPROVED ? "" : " Cena ešte čaká na potvrdenie od FI."} Podrobnosti sú v súťažných podmienkach.`,
      ],
    ],
  },
  {
    title: "Founder Institute",
    items: [
      [
        "Čo je Founder Institute?",
        "Globálny akcelerátor pre ľudí, ktorí s firmou ešte len začínajú. Bratislava je jeho miestna pobočka.",
      ],
      ["Musím mať firmu, aby som sa zapojil?", "Nie. Hackathon je pre ľudí s nápadom aj bez neho. Firmu nepotrebuješ."],
      ["Kto hackathon organizuje?", "Organizátor je uvedený na stránke hackathonu a v súťažných podmienkach."],
    ],
  },
] as const;
