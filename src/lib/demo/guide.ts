import { DEMO_IDS } from "./seed";

/**
 * The story told at a meeting, one step per screen: who we are, where we are and what to click.
 * Shown by components/demo/demo-guide.tsx when the app runs through `npm run demo` (docs/DEMO.md).
 */
export type GuideStep = {
  title: string;
  /** Who is signed in during the step; null = a visitor without an account. */
  persona: { id: string; label: string } | null;
  path: string;
  /** What the presenter does on this screen. */
  todo: string;
};

const LIVE = "/hackathons/fi-bratislava-hackathon";
const EVA = { id: DEMO_IDS.eva, label: "Eva, nová účastníčka" };
const JANA = { id: DEMO_IDS.jana, label: "Jana, líderka tímu" };
const ORGANIZER = { id: DEMO_IDS.organizer, label: "Zuzana, organizátorka" };
const JUDGE = { id: DEMO_IDS.judge, label: "Peter, porotca" };

export const GUIDE_STEPS: GuideStep[] = [
  {
    title: "Web",
    persona: null,
    path: "/",
    todo: "Takto vidí hackathon návštevník. Ľudia sú vymyslení a dátumy posunuté tak, aby hackathon bežal práve teraz.",
  },
  {
    title: "Registrácia",
    persona: EVA,
    path: LIVE,
    todo: "Zaškrtni podmienky a vek, klikni „Zaregistrovať sa“. Súhlasy pod nimi sú dobrovoľné.",
  },
  { title: "Tím", persona: JANA, path: `${LIVE}/team`, todo: "Tomáš sa chce pridať: klikni „Prijať“." },
  {
    title: "Odovzdanie",
    persona: JANA,
    path: `${LIVE}/submit`,
    todo: "Vpravo je, čo treba odovzdať. Chýba demo: vlož odkaz, potvrď pôvod projektu a odošli.",
  },
  {
    title: "Event naživo",
    persona: null,
    path: `${LIVE}/event`,
    todo: "Verejný prehľad: tímy, program a odpočet. Bez prihlásenia.",
  },
  {
    title: "Spustenie hodnotenia",
    persona: ORGANIZER,
    path: `/admin/hackathons/${DEMO_IDS.live}`,
    todo: "Stav prepni na „Hodnotí sa“ a klikni „Zmeniť stav“.",
  },
  {
    title: "Porota",
    persona: JUDGE,
    path: "/judge/fi-bratislava-hackathon",
    todo: "Oboduj 4 kritériá a ulož. Prejdi tak všetky tri projekty, neohodnotený má 0 bodov.",
  },
  {
    title: "Leaderboard na plátno",
    persona: null,
    path: `${LIVE}/event/present`,
    todo: "Poradie sa počíta samo. Kláves F zapne celú obrazovku.",
  },
  {
    title: "Vyhlásenie výsledkov",
    persona: ORGANIZER,
    path: `/admin/hackathons/${DEMO_IDS.live}/judging`,
    todo: "Klikni „Zverejniť výsledky“.",
  },
  {
    title: "Výsledky",
    persona: null,
    path: `${LIVE}/results`,
    todo: "Po vyhlásení (krok 9) je tu víťaz, poradie a víťazi kategórií.",
  },
  {
    title: "Certifikát",
    persona: JANA,
    path: "/dashboard",
    todo: "Po vyhlásení má Jana pri hackathone tlačidlo „Certifikát“.",
  },
];
