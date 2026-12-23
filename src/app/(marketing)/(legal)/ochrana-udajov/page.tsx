import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail, Fact, LegalDoc, LegalTable, Operator } from "@/components/legal/legal-doc";
import { LEGAL } from "@/lib/legal";
import { isErrorReportingOn } from "@/lib/observability";

export const metadata: Metadata = {
  title: "Ochrana osobných údajov",
  description: "Aké údaje spracúvame, prečo, ako dlho a aké máš práva.",
};

const { retention } = LEGAL;
const CONTRACT = "plnenie zmluvy, čl. 6 ods. 1 písm. b) GDPR";
const CONSENT = "súhlas, čl. 6 ods. 1 písm. a) GDPR";
const INTEREST = "oprávnený záujem, čl. 6 ods. 1 písm. f) GDPR";

/** Must describe what the app really stores (lib/db/schema.ts) and where it sends it. Update together with the code. */
const PURPOSES: React.ReactNode[][] = [
  [
    "Účet a profil",
    "e-mail, meno, zručnosti; nepovinne text o sebe, LinkedIn, GitHub a web alebo portfólio (pri prepojení GitHubu aj tvoje používateľské meno z GitHubu)",
    CONTRACT,
    "kým si účet nezmažeš",
  ],
  [
    "Registrácia a organizácia hackathonu",
    "registrácia, potvrdenie veku a podmienok, tím, projekt, certifikát",
    `${CONTRACT} (súťažné podmienky)`,
    `${retention.registrationMonths} mesiace po skončení hackathonu, tím a projekt víťazov ${retention.prizeYears} rokov`,
  ],
  [
    "Hodnotenie a odovzdanie ceny",
    "projekt, body a komentáre poroty, údaje víťazov a komunikácia s nimi",
    `${CONTRACT}; evidencia ceny čl. 6 ods. 1 písm. c) GDPR`,
    `${retention.prizeYears} rokov`,
  ],
  [
    "Odovzdanie ceny, ktorú poskytuje partner hackathonu",
    "meno, e-mail a projekt víťazov",
    `${CONTRACT} (odovzdanie ceny)`,
    "podľa zásad partnera",
  ],
  [
    "Žiadosť o hostovanie hackathonu",
    "meno alebo organizácia, odkaz na profil, publikum, nápad a naše rozhodnutie",
    "opatrenia pred uzavretím zmluvy, čl. 6 ods. 1 písm. b) GDPR",
    `${retention.applicationYears} rok po rozhodnutí`,
  ],
  ["Novinky o ďalších hackathonoch", "e-mail, meno", CONSENT, "do odvolania súhlasu"],
  [
    "Zverejnenie záznamov, snímok obrazovky a pitch videí",
    "podobizeň, hlas, meno",
    CONSENT,
    `do odvolania súhlasu, najdlhšie ${LEGAL.mediaYears} roky`,
  ],
  ...(LEGAL.partners.length > 0
    ? [
        [
          `Pracovné ponuky od partnerov (${LEGAL.partners.join(", ")})`,
          "meno, e-mail, LinkedIn, GitHub a web alebo portfólio",
          CONSENT,
          "do odvolania súhlasu",
        ],
      ]
    : []),
  [
    "Bezpečnosť a riešenie sporov",
    "nahlásenia porušenia kódexu, záznam zásahov organizátora, ochrana prihlásenia pred zneužitím",
    INTEREST,
    `${retention.incidentYears} rok`,
  ],
];

export default function PrivacyPage() {
  return (
    <LegalDoc
      title="Ochrana osobných údajov"
      lead="Aké údaje spracúvame, prečo, ako dlho a aké máš práva. Informácie podľa čl. 13 GDPR."
      sections={[
        {
          id: "kto",
          title: "Kto spracúva tvoje údaje",
          body: (
            <p>
              Prevádzkovateľom webu je <Operator />. Kontakt pre otázky k osobným údajom: <ContactEmail />. Údaje
              účastníkov hackathonu spracúva aj jeho organizátor, ktorého meno a kontakt sú v súťažných podmienkach toho
              hackathonu.
            </p>
          ),
        },
        {
          id: "ucely",
          title: "Aké údaje, prečo a na akom základe",
          body: (
            <LegalTable
              label="Účely spracúvania"
              head={["Účel", "Údaje", "Právny základ", "Ako dlho"]}
              rows={PURPOSES}
            />
          ),
        },
        {
          id: "komu",
          title: "Komu údaje poskytujeme",
          body: (
            <ul>
              <li>
                <strong>Sprostredkovatelia:</strong> Supabase (databáza, prihlásenie, súbory),{" "}
                <Fact value={LEGAL.hosting} missing="hosting webu" />, Resend (e-maily), Cloudflare Turnstile (ochrana
                prihlásenia), {LEGAL.chatTool} (komunikácia),{" "}
                <Fact value={LEGAL.callTool} missing="nástroj na hovory" /> (prezentácie) a Anthropic (zhrnutie projektu
                pre porotu a verejnú galériu projektov: posielame text projektu a názov tímu, nie mená a e-maily členov)
                {isErrorReportingOn(process.env) &&
                  ", Sentry (hlásenia chýb servera: chyba a adresa stránky, bez mena, e-mailu a IP adresy)"}
                .{" "}
                {LEGAL.processorContracts ? (
                  "S každým máme zmluvu o spracúvaní podľa čl. 28 GDPR."
                ) : (
                  <Fact value={null} missing="zmluvy o spracúvaní podľa čl. 28 GDPR" />
                )}
              </li>
              <li>
                <strong>GitHub alebo Google</strong>, ak sa cez ne prihlásiš alebo si v profile prepojíš GitHub (od
                GitHubu dostaneme iba meno, e-mail a používateľské meno, nie prístup k repozitárom).
              </li>
              <li>
                <strong>Organizátor hackathonu:</strong> ak sa zaregistruješ na hackathon, jeho organizátor vidí tvoje
                meno, e-mail, profil, registráciu so súhlasmi, tím a projekt. Iné hackathony nevidí. Kto to je, nájdeš
                na stránke hackathonu.
              </li>
              <li>
                <strong>Poskytovateľ ceny:</strong> údaje víťazov, ak cenu dáva partner hackathonu.
              </li>
              <li>
                <strong>Partneri a sponzori:</strong> len s tvojím výslovným súhlasom.
              </li>
              <li>
                <strong>Ostatní účastníci a verejnosť:</strong> meno, zručnosti a profil vidno na verejnej stránke tímu.
                Projekty a výsledky sú po vyhlásení verejné, certifikát vidí každý, komu dáš odkaz. E-mail
                nezverejňujeme.
              </li>
            </ul>
          ),
        },
        {
          id: "prenos",
          title: "Prenos mimo EÚ",
          body: (
            <p>
              Niektorí príjemcovia (napr. {LEGAL.chatTool}, Resend, Cloudflare, Anthropic, GitHub, Google) sídlia v USA.
              Prenos prebieha na základe rozhodnutia Európskej komisie o primeranosti (EU-US Data Privacy Framework), ak
              je príjemca certifikovaný, alebo na základe štandardných zmluvných doložiek.
            </p>
          ),
        },
        {
          id: "prava",
          title: "Tvoje práva",
          body: (
            <>
              <p>
                Máš právo na prístup k údajom, opravu, vymazanie, obmedzenie spracúvania, prenosnosť, právo namietať
                proti spracúvaniu na základe oprávneného záujmu a právo kedykoľvek odvolať súhlas.
              </p>
              <ul>
                <li>
                  V <Link href="/profile">profile</Link> si údaje upravíš, stiahneš, odvoláš súhlasy alebo zmažeš celý
                  účet.
                </li>
                <li>
                  S čímkoľvek ďalším napíš na <ContactEmail />, odpovieme do 1 mesiaca.
                </li>
                <li>
                  Sťažnosť môžeš podať na Úrad na ochranu osobných údajov Slovenskej republiky. Aktuálnu adresu nájdeš
                  na{" "}
                  <a href="https://dataprotection.gov.sk" target="_blank" rel="noreferrer">
                    dataprotection.gov.sk
                  </a>
                  .
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "povinnost",
          title: "Musíš údaje poskytnúť?",
          body: (
            <p>
              Údaje na registráciu sú potrebné na účasť, bez nich sa nemôžeš zúčastniť. Súhlasy sú dobrovoľné a účasť od
              nich nezávisí.
            </p>
          ),
        },
        {
          id: "automatizacia",
          title: "Automatizované rozhodovanie",
          body: (
            <p>
              Nepoužívame automatizované rozhodovanie ani profilovanie. Zhrnutie projektu pripravené pomocou AI je pre
              porotu len pomôcka, body dáva vždy človek.
            </p>
          ),
        },
      ]}
    />
  );
}
