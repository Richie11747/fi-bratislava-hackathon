import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail, Fact, LegalDoc, Operator, OrganizerLine } from "@/components/legal/legal-doc";
import { BRAND } from "@/lib/brand";
import { getHackathonBySlug } from "@/lib/db/queries/hackathons";
import { listCriteria } from "@/lib/db/queries/results";
import { isDatabaseConfigured } from "@/lib/env";
import { submissionChecklist, submissionValues } from "@/lib/hackathon/submission-checklist";
import { LEGAL, missingHackathonFacts, organizerOf } from "@/lib/legal";
import { loadMainEvent } from "@/lib/marketing";
import { formatDateTime } from "@/lib/time";
import { PrizePending } from "@/components/features/prize-pending";

export const metadata: Metadata = {
  title: "Súťažné podmienky",
  description: "Kto môže súťažiť, ako sa hodnotí a čo víťaz získa.",
};

/** `?hackathon=slug`, else our main event: organizer, dates, prize and criteria come from that hackathon's settings. */
async function loadTerms(slug: string | undefined) {
  if (!isDatabaseConfigured()) return null;
  const h = (slug ? await getHackathonBySlug(slug) : null) ?? (await loadMainEvent());
  return h && { h, criteria: await listCriteria(h.id) };
}

export default async function TermsPage({ searchParams }: { searchParams: Promise<{ hackathon?: string }> }) {
  const data = await loadTerms((await searchParams).hackathon);
  const h = data?.h;
  const criteria = data?.criteria ?? [];
  const weight = criteria.reduce((a, c) => a + c.weight, 0) || 1;
  const required = submissionChecklist(h?.requiredItems ?? [], submissionValues(null)).filter((i) => i.required);
  const { prize } = LEGAL;
  const organizer = h ? organizerOf(h) : null;
  const date = (d: Date | null | undefined, missing: string) => (
    <Fact value={d ? formatDateTime(d) : null} missing={missing} />
  );

  return (
    <LegalDoc
      title="Súťažné podmienky"
      incomplete={!h || missingHackathonFacts(h).length > 0}
      lead={`Štatút hackathonu${h ? ` ${h.title}` : ""}. Kto môže súťažiť, ako sa hodnotí a čo víťaz získa.`}
      sections={[
        {
          id: "organizator",
          title: "Organizátor",
          body: (
            <ol>
              <li>
                Organizátorom hackathonu {h?.title ?? <Fact value={null} missing="názov hackathonu" />} (ďalej
                „Hackathon“) je{" "}
                <OrganizerLine o={organizer ?? { name: null, seat: null, ico: null, register: null, email: null }} />{" "}
                (ďalej „Organizátor“). Kontakt: <ContactEmail email={organizer?.email ?? null} />.
              </li>
              <li>
                Web {BRAND.name} prevádzkuje <Operator /> (ďalej „Prevádzkovateľ“).{" "}
                {organizer?.name && organizer.name === LEGAL.operator.name
                  ? "Prevádzkovateľ je pri tomto Hackathone zároveň Organizátorom."
                  : "Prevádzkovateľ Hackathon iba sprostredkúva a poskytuje preň web. Nie je jeho organizátorom: za zadanie, hodnotenie a odovzdanie ceny zodpovedá Organizátor."}
              </li>
            </ol>
          ),
        },
        {
          id: "termin",
          title: "Termín a forma",
          body: (
            <ol>
              <li>
                Hackathon prebieha online od {date(h?.startsAt, "začiatok")} do {date(h?.endsAt, "koniec")}{" "}
                bratislavského času.
              </li>
              <li>
                Komunikácia prebieha na tomto webe a cez {LEGAL.chatTool}, prezentácie cez{" "}
                <Fact value={LEGAL.callTool} missing="nástroj na hovory" />. Účastník potrebuje vlastné zariadenie a
                pripojenie na internet.
              </li>
              <li>
                Organizátor môže z vážnych dôvodov (technické problémy, nízky počet prihlásených, vyššia moc) termín
                posunúť, zmeniť program alebo Hackathon zrušiť. Zmenu oznámi na webe a e-mailom registrovaným
                účastníkom.
              </li>
              <li>
                Ak Organizátor súťaž odvolá, účastníci, ktorí jej podmienky dovtedy prevažne alebo sčasti splnili, majú
                právo na primerané odškodnenie (§ 849 Občianskeho zákonníka). Organizátor ich na to pri odvolaní
                upozorní.
              </li>
            </ol>
          ),
        },
        {
          id: "ucast",
          title: "Kto sa môže zúčastniť",
          body: (
            <ol>
              <li>Fyzická osoba, ktorá dovŕšila 18 rokov a riadne sa zaregistrovala na tomto webe.</li>
              <li>
                Účasť je bezplatná: Organizátor nevyberá vstupné ani iný poplatok. Nie je podmienená kúpou žiadneho
                tovaru ani služby.
              </li>
              <li>
                Účastníci súťažia v tímoch po {h ? `${h.minTeamSize} až ${h.maxTeamSize}` : "2 až 5"} osôb. Jednotlivec
                sa môže pridať k tímu po registrácii.
              </li>
              <li>Súťažiť nemôžu zamestnanci Organizátora, porotcovia, mentori a ich blízke osoby.</li>
              <li>
                Účasť je možná: <Fact value={LEGAL.eligibility} missing="z celého sveta / len z EÚ" />. Organizátor
                nemôže odovzdať cenu osobe, ak by to porušilo medzinárodné sankcie.
              </li>
            </ol>
          ),
        },
        {
          id: "zadanie",
          title: "Priebeh a zadanie",
          body: (
            <ol>
              <li>Zadanie zverejní Organizátor na začiatku Hackathonu.</li>
              <li>
                Tímy odovzdajú projekt na tomto webe do {date(h?.submissionDeadline ?? h?.endsAt, "uzávierka")}. Povinné
                položky: {required.map((i) => i.label).join(", ")}. Video má najviac 3 minúty.
              </li>
              <li>
                Projekt musí vzniknúť počas Hackathonu. Je dovolené použiť open-source knižnice, verejné API, nástroje
                AI a vopred pripravený nápad. Kód a dizajn musia vzniknúť počas Hackathonu, inak to tím musí výslovne
                uviesť.
              </li>
              <li>
                Tím zodpovedá za to, že má právo použiť všetko, čo do projektu vloží (kód, obrázky, dáta, licencie
                tretích strán).
              </li>
            </ol>
          ),
        },
        {
          id: "hodnotenie",
          title: "Hodnotenie",
          body: (
            <ol>
              <li>
                Projekty hodnotí porota menovaná Organizátorom. Jej zloženie zverejní Organizátor na webe pred začiatkom
                Hackathonu.
              </li>
              <li>
                Porota rozhodne najneskôr <Fact value={LEGAL.juryDecides} missing="dokedy porota rozhodne" />.
              </li>
              <li>
                Kritériá:{" "}
                {criteria.length > 0 ? (
                  criteria.map((c) => `${c.name} ${Math.round((c.weight / weight) * 100)} %`).join(", ")
                ) : (
                  <Fact value={null} missing="kritériá" />
                )}
                .
              </li>
              <li>
                Porotca, ktorý má k tímu blízky vzťah (rodina, spoločná firma, investícia), sa hodnotenia daného tímu
                nezúčastní.
              </li>
              <li>
                Rozhodnutie poroty je konečné. Organizátor môže cenu neudeliť, ak žiadny projekt nesplní základné
                podmienky.
              </li>
            </ol>
          ),
        },
        {
          id: "cena",
          title: "Cena",
          body: (
            <ol>
              {h?.mainPrize ? (
                <>
                  <li>
                    Víťazný tím získa: <strong>{h.mainPrize}</strong>.{h.mainPrizeNote && ` ${h.mainPrizeNote}`}
                    <PrizePending />
                  </li>
                  <li className="whitespace-pre-line">
                    <Fact value={h.prizeTerms} missing="hodnota ceny a ako ju víťaz dostane" />
                  </li>
                </>
              ) : (
                <li>Hackathon nemá vypísanú hlavnú cenu.</li>
              )}
              <li>Cenu odovzdáva Organizátor.</li>
              <li>
                O rozdelení ceny sa dohodnú členovia víťazného tímu. Ak sa nedohodnú, delí sa podľa toho, ako sa kto na
                projekte podieľal.
              </li>
              <li>
                Organizátor oznámi víťazom výsledok e-mailom do {prize.notifyDays} dní. Ak víťaz neodpovie do{" "}
                {prize.replyDays} dní, cena prepadá.
              </li>
              <li>
                Cena je oslobodená od dane z príjmov do hodnoty 350 €. Zo sumy nad 350 € daň pri peňažnej cene zrazí
                ten, kto ju vypláca. Nepeňažnú cenu uvedie víťaz vo svojom daňovom priznaní. Organizátor mu vydá
                potvrdenie o cene a jej hodnote.
              </li>
            </ol>
          ),
        },
        {
          id: "dusevne-vlastnictvo",
          title: "Duševné vlastníctvo",
          body: (
            <ol>
              <li>Projekt patrí tímu. Organizátor ani Prevádzkovateľ nezískavajú k projektu vlastnícke práva.</li>
              <li>
                Účastník udeľuje Organizátorovi bezplatnú, nevýhradnú licenciu na použitie názvu projektu, popisu,
                snímok obrazovky a pitch videa na propagáciu Hackathonu a budúcich ročníkov, a to na dobu{" "}
                {LEGAL.mediaYears} rokov. Ak je na nich osoba, potrebný je aj jej samostatný súhlas.
              </li>
              <li>
                Vzťahy vo vnútri tímu (kto vlastní čo, či založia firmu) si tím upravuje sám a Organizátor do nich
                nevstupuje. Odporúča dohodnúť sa písomne ešte počas Hackathonu.
              </li>
              <li>
                <strong>Dôvernosť:</strong> Organizátor, porotcovia ani mentori nepodpisujú NDA. Účastník berie na
                vedomie, že nápady sa prezentujú pred porotou a ďalšími účastníkmi a nie sú chránené ako obchodné
                tajomstvo.
              </li>
            </ol>
          ),
        },
        {
          id: "diskvalifikacia",
          title: "Diskvalifikácia",
          body: (
            <p>
              Organizátor môže vylúčiť účastníka alebo tím, ktorý porušil tieto podmienky alebo{" "}
              <Link href="/kodex-spravania">Kódex správania</Link>, uviedol nepravdivé údaje, odovzdal cudzí projekt
              alebo porušil práva tretích osôb.
            </p>
          ),
        },
        {
          id: "zodpovednost",
          title: "Zodpovednosť",
          body: (
            <ol>
              <li>Organizátor nezodpovedá za výpadky internetu, platforiem tretích strán ani zariadení účastníkov.</li>
              <li>
                Organizátor nezodpovedá za obsah, ktorý zverejnia účastníci. Zodpovednosť za škodu spôsobenú úmyselne
                alebo hrubou nedbanlivosťou sa nevylučuje.
              </li>
            </ol>
          ),
        },
        {
          id: "udaje",
          title: "Osobné údaje a záznamy",
          body: (
            <p>
              Spracúvanie osobných údajov upravujú <Link href="/ochrana-udajov">Zásady ochrany osobných údajov</Link>.
              {" Údaje z registrácie a profilu dostane aj Organizátor. "}
              Prezentácie pred porotou sa môžu nahrávať. Zverejnenie záznamu, na ktorom je účastník, je možné len s jeho
              súhlasom.
            </p>
          ),
        },
        {
          id: "zaver",
          title: "Záverečné ustanovenia",
          body: (
            <ol>
              <li>Hackathon je súťaž založená na zručnosti. Nejde o hazardnú hru ani o žrebovanie.</li>
              <li>Tieto podmienky sa riadia právom Slovenskej republiky.</li>
              <li>
                Organizátor môže podmienky zmeniť pred začiatkom Hackathonu. Zmenu oznámi registrovaným účastníkom
                e-mailom.
              </li>
              <li>
                Podmienky sú platné od <Fact value={LEGAL.effectiveFrom} missing="dátum" />. Verzia textu:{" "}
                {LEGAL.version}.
              </li>
            </ol>
          ),
        },
      ]}
    />
  );
}
