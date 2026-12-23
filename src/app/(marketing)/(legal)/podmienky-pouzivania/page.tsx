import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail, Fact, LegalDoc, Operator } from "@/components/legal/legal-doc";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Podmienky používania",
  description: "Kto web prevádzkuje, čo je zadarmo a za čo zodpovedá organizátor hackathonu.",
};

/** Terms of the platform itself. The rules of one hackathon are in /sutazne-podmienky. */
export default function PlatformTermsPage() {
  return (
    <LegalDoc
      title="Podmienky používania"
      lead="Kto web prevádzkuje, čo je zadarmo a za čo zodpovedá organizátor hackathonu."
      sections={[
        {
          id: "web",
          title: "O webe",
          body: (
            <ol>
              <li>
                Web {BRAND.name} prevádzkuje <Operator /> (ďalej „Prevádzkovateľ“). Kontakt: <ContactEmail />.
              </li>
              <li>
                Web slúži hackathonu: účastníci sa tu zaregistrujú, nájdu si tím, odovzdajú projekt a dostanú výsledky.
              </li>
              <li>
                Hackathon má svojho organizátora. Je uvedený na stránke hackathonu a v jeho{" "}
                <Link href="/sutazne-podmienky">súťažných podmienkach</Link>. Prevádzkovateľ ním je iba vtedy, keď je
                tam uvedený.
              </li>
            </ol>
          ),
        },
        {
          id: "cena",
          title: "Čo to stojí",
          body: (
            <ol>
              <li>Účet aj účasť na hackathone sú zadarmo.</li>
              <li>Prevádzkovateľ si z ceny pre víťaza neberie žiadny podiel.</li>
              <li>Organizátor nesmie od účastníkov pýtať vstupné, registračný ani iný poplatok za účasť.</li>
            </ol>
          ),
        },
        {
          id: "ucet",
          title: "Účet",
          body: (
            <ol>
              <li>Účet vznikne prvým prihlásením. Môže ho mať osoba, ktorá dovŕšila 18 rokov.</li>
              <li>Za firmu, školu alebo združenie koná človek, ktorý má na to oprávnenie.</li>
              <li>Uvádzaj pravdivé údaje a prihlasovací kód ani odkaz nikomu nedávaj.</li>
              <li>
                Účet si môžeš kedykoľvek zmazať v <Link href="/profile">profile</Link>. Počas hackathonu, na ktorom sa
                zúčastňuješ, to nejde.
              </li>
            </ol>
          ),
        },
        {
          id: "organizator",
          title: "Organizátor hackathonu",
          body: (
            <ol>
              <li>
                Organizátor zodpovedá za zadanie, pravidlá, porotu, vyhodnotenie, cenu a jej odovzdanie. Údaje o sebe a
                o cene musí uviesť pravdivo a úplne.
              </li>
              <li>
                Osobné údaje účastníkov smie organizátor použiť iba na svoj hackathon. Podrobnosti sú v{" "}
                <Link href="/ochrana-udajov">zásadách ochrany osobných údajov</Link>.
              </li>
              <li>
                Prevádzkovateľ môže hackathon stiahnuť z webu, ak porušuje tieto podmienky, zákon alebo{" "}
                <Link href="/kodex-spravania">Kódex správania</Link>. Organizátorovi oznámi dôvod.
              </li>
            </ol>
          ),
        },
        {
          id: "obsah",
          title: "Tvoj obsah",
          body: (
            <ol>
              <li>
                Projekty, texty a obrázky ostávajú tvoje. Prevádzkovateľ ich ukladá a zobrazuje len preto, aby web
                fungoval.
              </li>
              <li>Vkladaj iba to, na čo máš právo. Nezákonný, urážlivý alebo škodlivý obsah tu nemá miesto.</li>
              <li>
                Taký obsah alebo hackathon nahlás na <ContactEmail />. Preveríme ho a napíšeme ti, ako sme rozhodli.
              </li>
            </ol>
          ),
        },
        {
          id: "zodpovednost",
          title: "Zodpovednosť",
          body: (
            <ol>
              <li>
                Prevádzkovateľ zodpovedá za prevádzku webu. Nezodpovedá za sľuby organizátora ani za to, či odovzdá
                cenu.
              </li>
              <li>Web môže mať výpadok. Prevádzkovateľ nezaručuje nepretržitú dostupnosť.</li>
              <li>
                Zodpovednosť za škodu spôsobenú úmyselne alebo hrubou nedbanlivosťou sa nevylučuje. Zákonné práva
                spotrebiteľa ostávajú nedotknuté.
              </li>
            </ol>
          ),
        },
        {
          id: "zaver",
          title: "Zmeny a platnosť",
          body: (
            <ol>
              <li>Podstatnú zmenu podmienok oznámime vopred na webe. Ak s ňou nesúhlasíš, môžeš si účet zmazať.</li>
              <li>Podmienky sa riadia právom Slovenskej republiky.</li>
              <li>
                Platia od <Fact value={LEGAL.effectiveFrom} missing="dátum" />. Verzia textu: {LEGAL.version}.
              </li>
            </ol>
          ),
        },
      ]}
    />
  );
}
