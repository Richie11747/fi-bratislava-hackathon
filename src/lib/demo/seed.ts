/**
 * Demo data for local preview without Supabase (see lib/demo/db.ts).
 * Produced as one SQL string so it runs as a single PGlite exec: no request can see a half-seeded DB.
 * Dates are relative to "now", so the live hackathon is always half-way through right after a reset
 * (on a Wednesday it runs Tuesday to Thursday; the guide says that the dates are shifted).
 */

export const DEMO_IDS = {
  organizer: "00000000-0000-4000-a000-000000000001",
  judge: "00000000-0000-4000-a000-000000000002",
  jana: "00000000-0000-4000-a000-000000000011",
  marek: "00000000-0000-4000-a000-000000000012",
  lucia: "00000000-0000-4000-a000-000000000013",
  tomas: "00000000-0000-4000-a000-000000000014",
  eva: "00000000-0000-4000-a000-000000000015",
  filip: "00000000-0000-4000-a000-000000000016",
  simona: "00000000-0000-4000-a000-000000000017",
  ondrej: "00000000-0000-4000-a000-000000000018",
  host: "00000000-0000-4000-a000-000000000021",
  live: "00000000-0000-4000-b000-000000000001",
  past: "00000000-0000-4000-b000-000000000002",
  hosted: "00000000-0000-4000-b000-000000000003",
} as const;

/** Accounts shown on the demo login screen, in this order. */
export const DEMO_PERSONAS = [
  {
    id: DEMO_IDS.eva,
    name: "Eva Mrázová",
    role: "Nová účastníčka",
    hint: "Ešte nie je registrovaná: vyskúšaj registráciu.",
  },
  {
    id: DEMO_IDS.tomas,
    name: "Tomáš Baláž",
    role: "Účastník bez tímu",
    hint: "Registrovaný, hľadá tím: pridaj sa kódom alebo pošli žiadosť.",
  },
  {
    id: DEMO_IDS.jana,
    name: "Jana Nováková",
    role: "Líderka tímu",
    hint: "Tím Paprika AI, rozpracované odovzdanie, čakajúca žiadosť.",
  },
  {
    id: DEMO_IDS.judge,
    name: "Peter Hudák",
    role: "Porotca",
    hint: "Hodnotí projekty, keď organizátorka prepne hackathon do fázy „Hodnotí sa“.",
  },
  {
    id: DEMO_IDS.host,
    name: "Dominik Vrba",
    role: "Správca jedného hackathonu",
    hint: "Má prístup iba k Skúšobnému eventu, hlavný hackathon v administrácii nevidí.",
  },
  {
    id: DEMO_IDS.organizer,
    name: "Zuzana Kráľová",
    role: "Organizátorka",
    hint: "Správa hackathonu, porota, ľudia a zverejňovanie.",
  },
] as const;

const q = (s: string | null) => (s === null ? "null" : `'${s.replace(/'/g, "''")}'`);
const ts = (d: Date | null) => (d === null ? "null" : `'${d.toISOString()}'`);
const arr = (xs: string[]) => `array[${xs.map(q).join(",")}]::text[]`;
const id = (prefix: string, n: number) => `00000000-0000-4000-${prefix}-${String(n).padStart(12, "0")}`;

const MAIN_PRIZE = "Miesto vo Founder Institute";

export function demoSeedSql(now = new Date()): string {
  // Whole hours: the agenda and announcements read 14:00, not 14:23 (every offset below stays on the same side of now).
  const hour = Math.floor(now.getTime() / 3_600_000) * 3_600_000;
  const H = (h: number) => new Date(hour + h * 3_600_000);
  const D = (d: number) => H(d * 24);
  const out: string[] = [];
  const I = DEMO_IDS;

  // ------------------------------------------------------------------ people
  const people: [string, string, string, string, string[], string | null][] = [
    [
      I.organizer,
      "Zuzana Kráľová",
      "zuzana@demo.example",
      "organizer",
      ["komunita", "produkt"],
      "Organizuje hackathon.",
    ],
    [I.judge, "Peter Hudák", "peter@demo.example", "judge", ["investície", "SaaS"], "Investor, mentor a porotca."],
    [
      I.jana,
      "Jana Nováková",
      "jana@demo.example",
      "participant",
      ["Python", "ML", "produkt"],
      "Dátová analytička, baví ma AI.",
    ],
    [I.marek, "Marek Horváth", "marek@demo.example", "participant", ["React", "TypeScript"], "Frontend vývojár."],
    [I.lucia, "Lucia Kováčová", "lucia@demo.example", "participant", ["dizajn", "Figma"], "Produktová dizajnérka."],
    [
      I.tomas,
      "Tomáš Baláž",
      "tomas@demo.example",
      "participant",
      ["Node.js", "Postgres"],
      "Backend, rád sa pridám k tímu.",
    ],
    [I.eva, "Eva Mrázová", "eva@demo.example", "participant", ["marketing", "pitch"], null],
    [I.filip, "Filip Šimko", "filip@demo.example", "participant", ["fintech", "Go"], "Backend vo fintech startupe."],
    [I.simona, "Simona Vargová", "simona@demo.example", "participant", ["biznis", "financie"], null],
    [I.ondrej, "Ondrej Polák", "ondrej@demo.example", "participant", ["IoT", "Python"], null],
    [
      I.host,
      "Dominik Vrba",
      "dominik@demo.example",
      "participant",
      ["video", "komunita"],
      "Točím videá o technológiách.",
    ],
  ];
  for (const [uid, name, email, role, skills, bio] of people) {
    out.push(`insert into auth.users (id, email) values (${q(uid)}, ${q(email)});`);
    out.push(
      `insert into profiles (id, email, full_name, role, skills, bio) values (${q(uid)}, ${q(email)}, ${q(name)}, ${q(role)}, ${arr(skills)}, ${q(bio)});`,
    );
  }
  // Profile links (made-up accounts): Jana linked her GitHub, the others typed theirs in.
  const links: [string, string | null, boolean, string | null, string | null][] = [
    [I.jana, "demo-jana-nova", true, "demo-jana-novakova", null],
    [I.lucia, null, false, "demo-lucia-kovacova", "https://portfolio.example.com/lucia"],
    [I.tomas, "demo-tomas-balaz", false, "demo-tomas-balaz", null],
  ];
  for (const [uid, gh, verified, li, web] of links) {
    out.push(
      `update profiles set github_url = ${q(gh && `https://github.com/${gh}`)}, github_verified_at = ${verified ? ts(D(-20)) : "null"}, linkedin_url = ${q(li && `https://www.linkedin.com/in/${li}`)}, website_url = ${q(web)} where id = ${q(uid)};`,
    );
  }

  // ------------------------------------------------------------------ hackathons
  const hackathon = (
    hid: string,
    slug: string,
    title: string,
    tagline: string,
    status: string,
    regOpen: Date,
    regClose: Date,
    start: Date,
    end: Date,
  ) =>
    out.push(
      `insert into hackathons (id, slug, title, tagline, description, rules, status, registration_opens_at, registration_closes_at, starts_at, ends_at, submission_deadline, min_team_size, max_team_size, required_items, created_by) values (` +
        [
          q(hid),
          q(slug),
          q(title),
          q(tagline),
          q("Tri kategórie, jeden víkend, online. Postav s tímom funkčný prototyp a odpitchuj ho porote."),
          q(
            "- Tím má 2 až 5 ľudí.\n- Kód musí vzniknúť počas hackathonu.\n- Odovzdávate repozitár a funkčné demo. Pitch deck v PDF odporúčame.\n- Po uzávierke sa odovzdanie uzamkne.",
          ),
          q(status),
          ts(regOpen),
          ts(regClose),
          ts(start),
          ts(end),
          ts(end),
          "2",
          "5",
          arr(["summary", "repoUrl", "demoUrl"]),
          q(I.organizer),
        ].join(", ") +
        `);`,
    );

  const liveStart = H(-20);
  const liveEnd = H(28);
  hackathon(
    I.live,
    "fi-bratislava-hackathon",
    "FI Bratislava Hackathon",
    "Víkendový online hackathon pre každého, kto chce postaviť niečo funkčné.",
    "live",
    D(-14),
    H(20),
    liveStart,
    liveEnd,
  );
  const pastStart = D(-60);
  const pastEnd = new Date(pastStart.getTime() + 44 * 3_600_000);
  hackathon(
    I.past,
    "skusobny-rocnik",
    "Skúšobný ročník",
    "Vymyslený ročník: ukážka víťazov a hodnotenia poroty.",
    "finished",
    D(-80),
    new Date(pastStart.getTime() - 2 * 3_600_000),
    pastStart,
    pastEnd,
  );

  out.push(
    `update hackathons set main_prize = ${q(MAIN_PRIZE)}, main_prize_note = 'Víťazný tím pokračuje v akceleračnom programe.', prize_terms = 'Ukážkový text. Hodnotu ceny, pre koľko členov tímu platí a dokedy ju víťaz dostane, potvrdí Founder Institute.', organizer_name = 'Ukážkové združenie', organizer_seat = 'Ukážková 1, Bratislava', organizer_email = 'organizator@example.com';`,
  );

  // ------------------------------------------------------------------ a second hackathon with its own manager (not on the home page)
  const hostedStart = D(12);
  const hostedEnd = new Date(hostedStart.getTime() + 24 * 3_600_000);
  hackathon(
    I.hosted,
    "skusobny-event",
    "Skúšobný event",
    "24 hodín na appku, ktorú budú ľudia naozaj otvárať.",
    "registration",
    D(-3),
    D(11),
    hostedStart,
    hostedEnd,
  );
  out.push(
    `update hackathons set kind = 'hosted', host_name = 'Dominik Vrba', host_bio = 'Točí videá o technológiách a s komunitou skúša nové appky.', host_url = 'https://example.com/dominik-vrba', description = 'Jedna noc, jeden deň a malá appka, ktorú si po hackathone necháš v mobile. Stačí nápad a chuť.', main_prize = 'Video o vašom projekte', main_prize_note = 'Víťazný tím predstaví appku v samostatnom videu.', prize_terms = 'Ukážkový text. Video natočí hostiteľ do 60 dní od vyhlásenia, termín dohodne s tímom.', organizer_name = 'Dominik Vrba', organizer_seat = 'Ukážková 7, Žilina', organizer_email = 'dominik@example.com' where id = ${q(I.hosted)};`,
  );
  out.push(`insert into hackathon_hosts (hackathon_id, user_id) values (${q(I.hosted)}, ${q(I.host)});`);
  (
    [
      ["Zo života", "Appka, ktorá vyrieši malú otravnú vec z bežného dňa."],
      ["Pre partiu", "Niečo, čo má zmysel, až keď to otvorí viac ľudí naraz."],
    ] as const
  ).forEach(([name, desc], i) =>
    out.push(
      `insert into categories (hackathon_id, name, description, sort_order) values (${q(I.hosted)}, ${q(name)}, ${q(desc)}, ${i});`,
    ),
  );
  (
    [
      ["Nápad", "Otvoril by som to aj zajtra?", 40],
      ["Prevedenie", "Funguje to v mobile?", 40],
      ["Predstavenie", "Pochopí to divák za minútu?", 20],
    ] as const
  ).forEach(([name, desc, w], i) =>
    out.push(
      `insert into judging_criteria (hackathon_id, name, description, weight, max_score, sort_order) values (${q(I.hosted)}, ${q(name)}, ${q(desc)}, ${w}, 10, ${i});`,
    ),
  );
  out.push(
    `insert into schedule_items (hackathon_id, title, description, starts_at, ends_at) values (${q(I.hosted)}, 'Štart a téma', 'Spoločný stream.', ${ts(hostedStart)}, ${ts(new Date(hostedStart.getTime() + 3_600_000))}), (${q(I.hosted)}, 'Uzávierka odovzdania', 'Repozitár a demo.', ${ts(hostedEnd)}, null);`,
  );

  // ------------------------------------------------------------------ categories + criteria (both main events)
  const cats = [
    [
      "Technológie a AI",
      "Umelá inteligencia, dáta, automatizácia, vývojárske nástroje, hardvér a IoT. Patrí sem všetko, kde je jadrom samotná technológia.",
    ],
    [
      "Biznis a peniaze",
      "Financie, obchod a e-shopy, marketing, práca a HR, produktivita a služby pre firmy. Patrí sem všetko o tom, ako ľudia a firmy zarábajú, míňajú a pracujú.",
    ],
    [
      "Ľudia a planéta",
      "Zdravie, vzdelávanie, mesto a doprava, klíma a energia, komunita, kultúra a šport. Patrí sem všetko, čo zlepšuje život ľudí alebo prostredie.",
    ],
  ];
  const crit: [string, string, number][] = [
    ["Problém a trh", "Je problém skutočný a dosť veľký?", 30],
    ["Riešenie a prototyp", "Funguje demo a rieši problém?", 30],
    ["Tím", "Vie tento tím produkt dotiahnuť?", 20],
    ["Pitch", "Je prezentácia jasná a presvedčivá?", 20],
  ];
  const catId = (h: number, i: number) => id("8c00", h * 10 + i);
  const critId = (h: number, i: number) => id("8d00", h * 10 + i);
  [I.live, I.past].forEach((hid, h) => {
    cats.forEach(([name, desc], i) =>
      out.push(
        `insert into categories (id, hackathon_id, name, description, prize, sort_order) values (${q(catId(h, i))}, ${q(hid)}, ${q(name)}, ${q(desc)}, null, ${i});`,
      ),
    );
    crit.forEach(([name, desc, w], i) =>
      out.push(
        `insert into judging_criteria (id, hackathon_id, name, description, weight, max_score, sort_order) values (${q(critId(h, i))}, ${q(hid)}, ${q(name)}, ${q(desc)}, ${w}, 10, ${i});`,
      ),
    );
  });

  // ------------------------------------------------------------------ schedule + announcements (live)
  const sched: [string, string, Date, Date | null][] = [
    ["Otvorenie a zadanie", "Úvod, pravidlá a kategórie.", liveStart, new Date(liveStart.getTime() + 3_600_000)],
    ["Hľadanie tímov", "Kto ešte nemá tím, nájde ho v sekcii Tímy.", H(-19), H(-17)],
    ["Mentorské hodiny", "Konzultácie s mentormi.", H(2), H(6)],
    ["Uzávierka odovzdania", "Repozitár, demo a pitch deck.", liveEnd, null],
    ["Pitche a vyhlásenie výsledkov", "Finalisti pitchujú porote naživo.", H(29), H(31)],
  ];
  for (const [title, desc, s, e] of sched)
    out.push(
      `insert into schedule_items (hackathon_id, title, description, starts_at, ends_at) values (${q(I.live)}, ${q(title)}, ${q(desc)}, ${ts(s)}, ${ts(e)});`,
    );
  const ann: [string, boolean, Date][] = [
    ["Hackathon beží!\nTermín odovzdania vidíte v agende. Nezabudnite nahrať pitch deck v PDF.", true, H(-20)],
    ["Mentorské hodiny o 2 hodiny\nPeter Hudák a ďalší mentori sú k dispozícii na konzultácie.", false, H(0)],
    ["Ešte hľadáte ľudí?\nTím Zelená Bratislava hľadá backend vývojára.", false, H(-6)],
  ];
  for (const [body, pinned, at] of ann)
    out.push(
      `insert into announcements (hackathon_id, author_id, body, pinned, created_at) values (${q(I.live)}, ${q(I.organizer)}, ${q(body)}, ${pinned}, ${ts(at)});`,
    );

  // ------------------------------------------------------------------ registrations
  const register = (hid: string, uid: string, at: Date) =>
    out.push(
      `insert into registrations (hackathon_id, user_id, status, accepted_rules_at, accepted_privacy_at, confirmed_adult_at, newsletter_consent_at, media_consent_at) values (${q(hid)}, ${q(uid)}, 'approved', ${ts(at)}, ${ts(at)}, ${ts(at)}, ${ts(uid === I.jana || uid === I.lucia ? at : null)}, ${ts(uid === I.ondrej ? null : at)});`,
    );
  for (const uid of [I.jana, I.marek, I.lucia, I.tomas, I.filip, I.simona, I.ondrej]) register(I.live, uid, D(-7));
  for (const uid of [I.jana, I.marek, I.lucia, I.filip, I.simona, I.ondrej]) register(I.past, uid, D(-70));

  // ------------------------------------------------------------------ teams
  type Team = {
    n: number;
    hid: string;
    cat: string;
    name: string;
    desc: string;
    code: string;
    leader: string;
    members: string[];
    looking: boolean;
  };
  const teamId = (n: number) => id("8e00", n);
  const teamsData: Team[] = [
    {
      n: 1,
      hid: I.live,
      cat: catId(0, 0),
      name: "Paprika AI",
      desc: "AI asistent, ktorý z fotky chladničky navrhne recept a nákupný zoznam.",
      code: "PAPRKA27",
      leader: I.jana,
      members: [I.marek],
      looking: true,
    },
    {
      n: 2,
      hid: I.live,
      cat: catId(0, 2),
      name: "Zelená Bratislava",
      desc: "Mapa zdieľaných bicyklov, kolobežiek a MHD v jednej appke.",
      code: "ZELENA23",
      leader: I.lucia,
      members: [I.ondrej],
      looking: true,
    },
    {
      n: 3,
      hid: I.live,
      cat: catId(0, 1),
      name: "Splátka",
      desc: "Delenie účtov medzi spolubývajúcimi cez okamžité platby.",
      code: "SPLATKA4",
      leader: I.filip,
      members: [I.simona],
      looking: false,
    },
    {
      n: 11,
      hid: I.past,
      cat: catId(1, 1),
      name: "Kasička",
      desc: "Sporenie na drobné pre tínedžerov.",
      code: "KASCKA88",
      leader: I.filip,
      members: [I.simona],
      looking: false,
    },
    {
      n: 12,
      hid: I.past,
      cat: catId(1, 0),
      name: "Lekárnik",
      desc: "Kontrola liekových interakcií pomocou AI.",
      code: "LEKARN55",
      leader: I.jana,
      members: [I.marek],
      looking: false,
    },
    {
      n: 13,
      hid: I.past,
      cat: catId(1, 2),
      name: "Odpad Radar",
      desc: "Hlásenie čiernych skládok s fotkou a GPS.",
      code: "RADAR777",
      leader: I.lucia,
      members: [I.ondrej],
      looking: false,
    },
  ];
  for (const t of teamsData) {
    out.push(
      `insert into teams (id, hackathon_id, category_id, name, description, invite_code, leader_id, looking_for_members) values (${q(teamId(t.n))}, ${q(t.hid)}, ${q(t.cat)}, ${q(t.name)}, ${q(t.desc)}, ${q(t.code)}, ${q(t.leader)}, ${t.looking});`,
    );
    out.push(
      `insert into team_members (team_id, hackathon_id, user_id, role) values (${q(teamId(t.n))}, ${q(t.hid)}, ${q(t.leader)}, 'leader');`,
    );
    for (const m of t.members)
      out.push(
        `insert into team_members (team_id, hackathon_id, user_id, role) values (${q(teamId(t.n))}, ${q(t.hid)}, ${q(m)}, 'member');`,
      );
  }
  out.push(
    `insert into join_requests (team_id, user_id, message) values (${q(teamId(1))}, ${q(I.tomas)}, 'Ahoj, robím backend v Node.js a Postgres. Rád pomôžem s API.');`,
  );

  // ------------------------------------------------------------------ submissions
  type Sub = {
    n: number;
    team: number;
    hid: string;
    title: string;
    summary: string;
    stack: string[];
    submitted: Date | null;
    locked: boolean;
  };
  const subId = (n: number) => id("8f00", n);
  const subs: Sub[] = [
    {
      n: 1,
      team: 1,
      hid: I.live,
      title: "Paprika",
      summary: "Odfoť chladničku, dostaneš recept.",
      stack: ["Next.js", "Claude API"],
      submitted: null,
      locked: false,
    },
    {
      n: 2,
      team: 2,
      hid: I.live,
      title: "Zelená Bratislava",
      summary: "Bicykle, kolobežky a MHD v jednej mape s cenou trasy.",
      stack: ["Flutter", "PostGIS"],
      submitted: H(-5),
      locked: false,
    },
    {
      n: 3,
      team: 3,
      hid: I.live,
      title: "Splátka",
      summary: "Spravodlivé delenie nákladov za byt.",
      stack: ["React Native", "Go"],
      submitted: H(-2),
      locked: false,
    },
    {
      n: 11,
      team: 11,
      hid: I.past,
      title: "Kasička",
      summary: "Sporenie na drobné pre tínedžerov s rodičovskou kontrolou.",
      stack: ["Flutter", "Firebase"],
      submitted: pastEnd,
      locked: true,
    },
    {
      n: 12,
      team: 12,
      hid: I.past,
      title: "Lekárnik",
      summary: "Upozorní na nebezpečné kombinácie liekov.",
      stack: ["Python", "FastAPI"],
      submitted: pastEnd,
      locked: true,
    },
    {
      n: 13,
      team: 13,
      hid: I.past,
      title: "Odpad Radar",
      summary: "Občania hlásia skládky, mesto vidí mapu.",
      stack: ["Vue", "Supabase"],
      submitted: pastEnd,
      locked: true,
    },
  ];
  for (const s of subs)
    out.push(
      `insert into submissions (id, team_id, hackathon_id, title, summary, description, repo_url, demo_url, tech_stack, submitted_at, locked) values (${q(subId(s.n))}, ${q(teamId(s.team))}, ${q(s.hid)}, ${q(s.title)}, ${q(s.summary)}, ${q(s.summary)}, ${q(`https://github.com/example/${s.title.toLowerCase().replace(/\s/g, "-")}`)}, ${q(s.submitted ? "https://example.com" : null)}, ${arr(s.stack)}, ${ts(s.submitted)}, ${s.locked});`,
    );

  // ------------------------------------------------------------------ mentor slots (live): 30 min each, one already taken
  const slots: [string, number, number | null][] = [
    [I.judge, 2, null],
    [I.judge, 2.5, null],
    [I.judge, 3, 2],
    [I.organizer, 4, null],
    [I.organizer, 4.5, null],
  ];
  slots.forEach(([mentor, at, team]) =>
    out.push(
      `insert into mentor_slots (hackathon_id, mentor_id, starts_at, ends_at, meeting_url, booked_by_team_id) values (${q(I.live)}, ${q(mentor)}, ${ts(H(at))}, ${ts(H(at + 0.5))}, 'https://meet.google.com/demo-mentoring', ${team === null ? "null" : q(teamId(team))});`,
    ),
  );

  // ------------------------------------------------------------------ judging + results (past hackathon)
  out.push(`insert into judge_assignments (hackathon_id, judge_id) values (${q(I.past)}, ${q(I.judge)});`);
  out.push(`insert into judge_assignments (hackathon_id, judge_id) values (${q(I.live)}, ${q(I.judge)});`);
  const marks: Record<number, number[][]> = {
    11: [
      [9, 8, 9, 9],
      [8, 9, 8, 9],
    ],
    12: [
      [8, 8, 7, 8],
      [9, 7, 8, 7],
    ],
    13: [
      [7, 7, 8, 6],
      [7, 8, 6, 7],
    ],
  };
  for (const [sub, byJudge] of Object.entries(marks))
    byJudge.forEach((vals, j) =>
      vals.forEach((v, c) =>
        out.push(
          `insert into scores (submission_id, judge_id, criterion_id, value) values (${q(subId(Number(sub)))}, ${q(j === 0 ? I.judge : I.organizer)}, ${q(critId(1, c))}, ${v});`,
        ),
      ),
    );
  [11, 12, 13].forEach((sub, i) =>
    out.push(
      `insert into results (hackathon_id, submission_id, rank, prize_label, published_at) values (${q(I.past)}, ${q(subId(sub))}, ${i + 1}, ${q(i === 0 ? MAIN_PRIZE : null)}, ${ts(D(-57))});`,
    ),
  );
  // category rankings: one project per category in the past hackathon, so each wins its own
  (
    [
      [11, 1],
      [12, 0],
      [13, 2],
    ] as const
  ).forEach(([sub, cat]) =>
    out.push(
      `insert into results (hackathon_id, category_id, submission_id, rank, prize_label, published_at) values (${q(I.past)}, ${q(catId(1, cat))}, ${q(subId(sub))}, 1, null, ${ts(D(-57))});`,
    ),
  );

  return out.join("\n");
}
