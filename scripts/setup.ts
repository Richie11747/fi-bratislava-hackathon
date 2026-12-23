/**
 * One-command setup after filling .env.local:
 *   npm run setup                → checks env, runs migrations, creates the Founder Institute hackathon as a draft
 *   npm run setup -- --organizer you@email.sk
 *                                → also makes that (already signed-in) user an organizer
 *   npm run setup -- --only-organizer --organizer you@email.sk
 *                                → only the role change
 *
 * Safe to re-run: migrations are tracked by drizzle-kit and the seed skips an existing slug.
 * Never prints secret values, only whether each variable is set.
 */
import { spawnSync } from "node:child_process";
import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local" });

const REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "DATABASE_URL",
] as const;

const DEMO_SLUG = "fi-bratislava-hackathon";

function step(msg: string) {
  console.log(`\n▸ ${msg}`);
}

function fail(msg: string): never {
  console.error(`\n✗ ${msg}`);
  process.exit(1);
}

function checkEnv() {
  step("Kontrolujem .env.local");
  const missing = REQUIRED.filter((k) => !process.env[k]?.trim() || process.env[k]!.includes("YOUR-PROJECT"));
  for (const k of REQUIRED) console.log(`  ${missing.includes(k) ? "✗ chýba" : "✓"}  ${k}`);
  if (missing.length) fail("Doplň chýbajúce hodnoty do .env.local (návod je v README, časť Supabase).");
  if (!/^https:\/\/.+\.supabase\.co\/?$/.test(process.env.NEXT_PUBLIC_SUPABASE_URL!)) {
    fail("NEXT_PUBLIC_SUPABASE_URL má mať tvar https://<projekt>.supabase.co");
  }
  if (process.env.DATABASE_URL!.includes("[YOUR-PASSWORD]")) {
    fail("V DATABASE_URL je ešte [YOUR-PASSWORD]: dosaď heslo k databáze.");
  }
}

function migrate() {
  step("Spúšťam migrácie (tabuľky, RLS, úložisko pre decky, realtime)");
  const r = spawnSync("npx", ["drizzle-kit", "migrate"], { stdio: "inherit", shell: true });
  if (r.status !== 0) fail("Migrácie zlyhali. Skontroluj DATABASE_URL (heslo, port 6543 alebo 5432).");
}

/** Friday 18:00 Bratislava time, at least `minDays` from now. */
function nextFriday(minDays: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + minDays);
  while (d.getDay() !== 5) d.setDate(d.getDate() + 1);
  d.setUTCHours(17, 0, 0, 0); // 17:00 UTC = 18:00 CET; good enough for demo data
  return d;
}

const hours = (base: Date, h: number) => new Date(base.getTime() + h * 3_600_000);

async function seed(sql: postgres.Sql) {
  step("Zakladám ukážkový hackathon");
  const existing = await sql`select id from hackathons where slug = ${DEMO_SLUG}`;
  if (existing.length) {
    console.log("  ✓ už existuje, preskakujem");
    return;
  }

  const start = nextFriday(14);
  const end = hours(start, 44); // Sunday 14:00
  const [h] = await sql`
    insert into hackathons (slug, title, tagline, description, rules, status,
      registration_opens_at, registration_closes_at, starts_at, ends_at, submission_deadline,
      min_team_size, max_team_size, kind, host_name, main_prize, main_prize_note)
    values (
      ${DEMO_SLUG},
      'FI Bratislava Hackathon',
      'Víkendový online hackathon pre každého, kto chce postaviť niečo funkčné.',
      ${"Tri kategórie, jeden víkend, online. Postav s tímom funkčný prototyp a odpitchuj ho porote."},
      ${"- Tím má 2 až 5 ľudí.\n- Kód musí vzniknúť počas hackathonu.\n- Odovzdávate repozitár, demo a pitch deck v PDF.\n- Po uzávierke sa odovzdanie uzamkne."},
      'draft',
      now(), ${hours(start, -2)}, ${start}, ${end}, ${end},
      2, 5, 'main', 'Founder Institute Bratislava', 'Miesto vo Founder Institute',
      'Víťazný tím pokračuje v akceleračnom programe.'
    )
    returning id`;

  await sql`
    insert into categories (hackathon_id, name, description, prize, sort_order) values
      (${h.id}, 'Technológie a AI', 'Umelá inteligencia, dáta, automatizácia, vývojárske nástroje, hardvér a IoT. Patrí sem všetko, kde je jadrom samotná technológia.', null, 0),
      (${h.id}, 'Biznis a peniaze', 'Financie, obchod a e-shopy, marketing, práca a HR, produktivita a služby pre firmy. Patrí sem všetko o tom, ako ľudia a firmy zarábajú, míňajú a pracujú.', null, 1),
      (${h.id}, 'Ľudia a planéta', 'Zdravie, vzdelávanie, mesto a doprava, klíma a energia, komunita, kultúra a šport. Patrí sem všetko, čo zlepšuje život ľudí alebo prostredie.', null, 2)`;

  await sql`
    insert into judging_criteria (hackathon_id, name, description, weight, max_score, sort_order) values
      (${h.id}, 'Problém a trh', 'Je problém skutočný a dosť veľký?', 30, 10, 0),
      (${h.id}, 'Riešenie a prototyp', 'Funguje demo a rieši problém?', 30, 10, 1),
      (${h.id}, 'Tím', 'Vie tento tím produkt dotiahnuť?', 20, 10, 2),
      (${h.id}, 'Pitch', 'Je prezentácia jasná a presvedčivá?', 20, 10, 3)`;

  await sql`
    insert into schedule_items (hackathon_id, title, description, starts_at, ends_at) values
      (${h.id}, 'Otvorenie a zadanie', 'Úvod, pravidlá a kategórie.', ${start}, ${hours(start, 1)}),
      (${h.id}, 'Hľadanie tímov', 'Kto ešte nemá tím, nájde ho v sekcii Tímy.', ${hours(start, 1)}, ${hours(start, 3)}),
      (${h.id}, 'Mentorské hodiny', 'Konzultácie s mentormi.', ${hours(start, 16)}, ${hours(start, 20)}),
      (${h.id}, 'Uzávierka odovzdania', 'Repozitár, demo a pitch deck.', ${end}, null),
      (${h.id}, 'Pitche a vyhlásenie výsledkov', 'Finalisti pitchujú porote naživo.', ${hours(end, 1)}, ${hours(end, 3)})`;

  console.log(`  ✓ koncept /hackathons/${DEMO_SLUG}, verejnosť ho nevidí (štart ${start.toISOString().slice(0, 10)})`);
}

async function makeOrganizer(sql: postgres.Sql, email: string) {
  step(`Nastavujem rolu organizátora pre ${email}`);
  const rows = await sql`update profiles set role = 'organizer' where lower(email) = lower(${email}) returning id`;
  if (!rows.length) {
    console.log("  ! Tento e-mail ešte nemá účet. Prihlás sa raz na /login a spusti príkaz znova.");
    return;
  }
  await sql`update hackathons set created_by = ${rows[0].id} where slug = ${DEMO_SLUG} and created_by is null`;
  console.log("  ✓ hotovo, administrácia je na /admin");
}

async function main() {
  checkEnv();
  const onlyOrganizer = process.argv.includes("--only-organizer");
  if (!onlyOrganizer) migrate();

  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
  try {
    if (!onlyOrganizer) await seed(sql);
    const i = process.argv.indexOf("--organizer");
    const email = i > -1 ? process.argv[i + 1] : undefined;
    if (email) await makeOrganizer(sql, email);
  } finally {
    await sql.end();
  }
  console.log("\n✓ Hotovo. Spusti `npm run dev` a otvor stránku.");
}

main().catch((e: unknown) => fail(e instanceof Error ? e.message : String(e)));
