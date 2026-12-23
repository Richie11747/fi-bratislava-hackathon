# FI Bratislava Hackathon

[![Kontrola](https://github.com/Richie11747/fi-bratislava-hackathon/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Richie11747/fi-bratislava-hackathon/actions/workflows/ci.yml)

Web pre víkendový online hackathon: od registrácie a hľadania tímu cez odovzdanie projektu a hodnotenie poroty až po výsledky a certifikát. Všetko na jednom mieste, po slovensky, pre mobil aj počítač.

_A web platform for running an online hackathon end to end: registration, teams, submissions, judging, live leaderboard and certificates. The interface and docs are in Slovak._

![Úvodná stránka](docs/screenshots/uvod.png)

> **Stav: ukážka.** Projekt je pripravený pre Founder Institute Bratislava, ktorý zatiaľ písomne nepotvrdil názov ani cenu. Nie je to oficiálny web Founder Institute. Ostrá registrácia je preto v kóde vypnutá ([prečo a čo chýba](#kým-nie-je-súhlas)).

## Vyskúšaj si to

Netreba účet, databázu ani kľúče. Prvé spustenie trvá približne 5 až 10 minút, väčšinou sa iba čaká. Ďalšie sú hneď.

1. Nainštaluj [Node.js](https://nodejs.org), verziu 24 (LTS).
2. Na tejto stránke klikni na zelené tlačidlo **Code → Download ZIP** a súbor rozbaľ.
3. Otvor v rozbalenom priečinku terminál. Je to priečinok, v ktorom vidíš súbor `package.json`.
   - **Windows:** klikni pravým na prázdne miesto a vyber **Otvoriť v termináli**.
   - **Mac:** napíš do Terminálu `cd ` s medzerou, potiahni doň priečinok a stlač Enter.
4. Spusti jediný príkaz. Sám stiahne, čo treba, a ukážku pripraví:

   ```bash
   npm run demo
   ```

5. Keď sa objaví „Ukážka beží“, otvor http://localhost:3130.

Lišta dole ťa prevedie celým príbehom v 11 krokoch (asi 10 minút) a sama ťa prihlási ako správnu osobu. Ľudia a projekty sú vymyslení, e-maily sa neposielajú a všetko ostáva v tvojom počítači. Ukážku vypneš v termináli cez `Ctrl+C`.

<details>
<summary><strong>Keď to nejde</strong></summary>

- **„npm nie je rozpoznaný“ alebo „command not found“:** Node.js ešte nie je nainštalovaný, alebo treba terminál zavrieť a otvoriť znova.
- **Windows píše „running scripts is disabled“:** spusti `npm.cmd run demo`.
- **„Could not read package.json“:** terminál je v inom priečinku. ZIP po rozbalení často vytvorí priečinok v priečinku, treba ten vnútorný.
- **„Port 3130 je obsadený“:** ukážka už beží v inom okne.
- **Uzávierka v ukážke už prešla:** beží dlhšie než deň. Klikni v lište na **Odznova**.

</details>

## Čo vie

| Kto             | Čo môže                                                                                                                                                                                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Účastník**    | prihlásiť sa kódom z e-mailu, založiť tím alebo si ho nájsť, pozvať ľudí kódom, rezervovať si mentora, odovzdať projekt aj s PDF prezentáciou, prečítať si spätnú väzbu a stiahnuť certifikát |
| **Porota**      | hodnotiť podľa vážených kritérií, písať komentáre, nahlásiť konflikt záujmov                                                                                                                  |
| **Organizátor** | nastaviť termíny, kategórie, kritériá, program a cenu, posielať oznamy, spravovať tímy a účastníkov, zverejniť výsledky, exportovať CSV a pripraviť ďalší ročník                              |
| **Hostiteľ**    | spravovať iba svoj hackathon, zverejnenie schvaľuje organizátor                                                                                                                               |
| **Verejnosť**   | sledovať tímy, program, živé poradie a galériu projektov, aj na veľkom plátne                                                                                                                 |

Navyše: AI zhrnutia projektov pre porotu (body neudeľujú), oznamy do Discordu, stiahnutie a zmazanie vlastných údajov, automatické mazanie starých údajov.

| Lobby tímu                                                 | Výsledky                                              |
| ---------------------------------------------------------- | ----------------------------------------------------- |
| ![Lobby s odpočtom a oznamami](docs/screenshots/lobby.png) | ![Výsledky hackathonu](docs/screenshots/vysledky.png) |

![Administrácia hackathonu](docs/screenshots/admin.png)

## Stack

| Oblasť                   | Technológie                                                                   |
| ------------------------ | ----------------------------------------------------------------------------- |
| Web                      | Next.js 16 (App Router, server actions), React 19, TypeScript                 |
| Vzhľad                   | Tailwind CSS v4, shadcn/ui, Radix UI, písmo Inter                             |
| Databáza a prihlásenie   | Supabase (Postgres, Auth, Storage, Realtime), Drizzle ORM, Zod                |
| Demo a testy bez servera | PGlite (Postgres priamo v Node.js)                                            |
| E-maily a prevádzka      | Resend, Vercel vrátane Cron, voliteľne Sentry, Cloudflare Turnstile a Discord |
| AI                       | Claude API (Anthropic), voliteľné                                             |
| Kontrola kvality         | Vitest, Playwright, axe (prístupnosť), ESLint, Prettier, Semgrep              |

## Kým nie je súhlas

Kým je `FI_APPROVED = false` v `src/lib/brand.ts`:

- na každej stránke je lišta „Ukážka“ a pri cene „čaká na potvrdenie“,
- web je skrytý pred vyhľadávačmi,
- na ostrom serveri sa koncept nedá zverejniť a nikto sa nezaregistruje, ani na už zverejnený hackathon.

Registráciu na ostrom webe otvorí až súhlas spolu s doplnenými právnymi údajmi ([docs/LEGAL.md](docs/LEGAL.md)). Logo FI nepoužívame, kým ho nepošlú. Web prevádzkuje Sparke.

## Vývoj s vlastnou databázou

```bash
npm install
cp .env.example .env.local   # doplň 4 hodnoty zo Supabase (návod nižšie)
npm run setup                # migrácie + RLS + úložisko + koncept hackathonu
npm run dev                  # http://localhost:3000
```

### Demo režim (bez Supabase)

Keď je `DATABASE_URL` prázdny, appka beží na lokálnej Postgres databáze priamo v Node procese (PGlite, dáta v `.demo-data/`, mimo gitu) s ukážkovými dátami:
hackathon, ktorý práve beží, vymyslený skúšobný ročník s výsledkami a druhý event na skúšku prístupových práv. Na `/login` sa prihlásiš jedným klikom za
pripravenú osobu (nová účastníčka, účastník bez tímu, líderka tímu, porotca, správca jedného hackathonu, organizátorka) alebo si vymyslíš nový účet. Žiadne e-maily sa neposielajú.

Celý cyklus hodnotenia v deme: organizátorka v `/admin` prepne hackathon na „Hodnotí sa“ → porotca Peter na `/judge` ohodnotí
odovzdané projekty → organizátorka v `/admin` skontroluje priebežné poradie (aj ako CSV) a klikne „Zverejniť výsledky“ →
poradie je na `/hackathons/<slug>/results` a každý tím vidí svoju spätnú väzbu na stránke Odovzdanie.
`npm run demo:reset` zmaže demo dáta (potom reštartuj `npm run dev`). Po doplnení `DATABASE_URL` sa demo režim sám vypne; vypnúť ho dá aj `DEMO_MODE=0`. Na produkčnom serveri (`npm start`, Vercel) sa bez `DEMO_MODE=1` nezapne, aby zabudnutá databáza neotvorila prihlásenie bez hesla.

### Nastavenie Supabase (raz)

1. Na supabase.com vytvor projekt v regióne **EU (Frankfurt)**. Heslo k databáze si ulož.
2. Do `.env.local` doplň:
   - `NEXT_PUBLIC_SUPABASE_URL`: Project Settings → API → Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Project Settings → API Keys → anon / publishable
   - `SUPABASE_SERVICE_ROLE_KEY`: Project Settings → API Keys → service_role / secret (iba server, nikdy necommitovať)
   - `DATABASE_URL`: tlačidlo **Connect** → Transaction pooler → URI, s dosadeným heslom
   - `NEXT_PUBLIC_SITE_URL`: adresa, na ktorej beží appka (lokálne `http://localhost:3000`)
3. Authentication → URL Configuration: Site URL = `NEXT_PUBLIC_SITE_URL`, do Redirect URLs pridaj `<NEXT_PUBLIC_SITE_URL>/auth/callback` (a neskôr produkčnú URL).
4. `npm run setup`: skontroluje kľúče (nevypisuje ich), spustí migrácie a založí hackathon ako koncept (verejnosť ho nevidí). Opakované spustenie je bezpečné.
5. Prihlás sa na `/login` e-mailom a potom sa sprav organizátorom:
   `npm run setup -- --only-organizer --organizer tvoj@email.sk`
6. Voliteľne: Authentication → Providers: **GitHub** a **Google** (tlačidlá sa na `/login` ukážu samy do 5 minút po zapnutí) s ich OAuth client ID/secret. Callback pre oba: `https://<projekt>.supabase.co/auth/v1/callback`.
7. Pre tlačidlo „Prepojiť s GitHubom“ v profile: Authentication → Sign In / Providers → zapni **Allow manual linking** (a GitHub z bodu 6). Bez toho ostane v profile iba pole na odkaz.

## Skripty

- `npm run dev` / `build` / `start`: Next.js
- `npm run setup`: kontrola `.env.local`, migrácie a koncept hackathonu; `-- --organizer <e-mail>` pridá rolu organizátora
- `npm run email:test -- <e-mail>`: pošle skúšobný e-mail cez Resend a ukáže, prečo prípadne neprešiel
- `npm run demo` / `demo:build` / `demo:check`: ukážka so sprievodcom, jej príprava vopred a skúška nanečisto na produkčnom builde ([docs/DEMO.md](docs/DEMO.md))
- `npm run demo:reset`: zmaže lokálnu demo databázu (`.demo-data/`); pri ďalšom štarte sa vytvorí nanovo
- `npm run typecheck` / `lint` / `test`: TypeScript, ESLint, Vitest
- `npm run format` / `format:check`: Prettier (šírka 120, zoradené Tailwind triedy)
- `npm run e2e`: Playwright, celý tok v prehliadači (registrácia, tím, odovzdanie, hodnotenie, zverejnenie, prístupové práva, prístupnosť). Spustí vlastný `next dev` na porte 3200 s čerstvými demo dátami v `.e2e-data/`, `.env.local` ani Supabase nepoužije. Prvýkrát: `npx playwright install chromium`, report: `npx playwright show-report`
- `npm run security` / `security:full`: bezpečnostná kontrola (zraniteľné balíčky, prístupové pravidlá celého kódu, databáza, tajomstvá v builde; `full` navyše každá adresa × každá rola a Semgrep). Pravidlá sú v `src/lib/security/access-policy.ts`, návod v [docs/SECURITY.md](docs/SECURITY.md)
- `npm run db:generate` / `db:migrate` / `db:studio`: nová migrácia zo `src/lib/db/schema.ts`, jej aplikovanie, prehliadač DB

## Pravidlá architektúry (aby v tom nebol chaos)

```
src/
  app/(marketing)/    verejný web: landing, info stránky, právne dokumenty
  app/(auth)/         prihlásenie
  app/(app)/          sekcia pre prihlásených (dashboard, profil, porota)
  app/hackathons/     stránka hackathonu, lobby, tímy, odovzdanie, výsledky; event/ = verejný prehľad a plátno
  app/event/          krátka adresa, presmeruje na aktuálny hlavný event
  app/(admin)/        organizátori, a hostitelia iba pri svojom hackathone
  app/auth/           callback + odhlásenie (route handlery)
  components/ui/      základné prvky (štýlované iba cez tokeny)
  components/layout/  hlavička a pod.
  components/features/, event/, marketing/, legal/  časti jednotlivých sekcií
  lib/actions/        server actions (všetky zmeny dát)
  lib/auth/           session, roly (requireUser, requireRole) a hostitelia (hackathon-access.ts)
  lib/db/             Drizzle schéma, klient a čítanie dát (queries/)
  lib/hackathon/      pravidlá bez databázy: fázy, bodovanie, certifikáty (unit testy vedľa)
  lib/brand.ts        ← názov a popis webu, poistka do súhlasu FI
  lib/legal.ts        prevádzkovateľ a čo treba pred zverejnením vyplniť
  lib/demo/           demo režim: lokálna databáza, vymyslené dáta, sprievodca
  lib/supabase/       Supabase klienti (server, prehliadač)
  lib/validations/    Zod schémy zdieľané formulármi a server actions
  lib/retention.ts    mazanie starých údajov (pravidlá v lib/hackathon/retention.ts)
  lib/csp.ts          Content Security Policy s nonce
  proxy.ts            každá požiadavka: CSP, obnovenie prihlásenia, ochrana súkromných stránok
  instrumentation.ts  hlásenie chýb servera (Sentry, voliteľné)
  styles/tokens.css   ← JEDINÉ miesto pre farby, glow, radiusy
drizzle/              SQL migrácie (0001_rls.sql = bezpečnostné politiky)
```

1. **Dizajn = `src/styles/tokens.css` + fonty v `src/app/layout.tsx`.** Komponenty používajú iba sémantické triedy (`bg-background`, `text-primary`, `shadow-glow`, `glass`, `text-gradient`), nikdy hex farby. Nový dizajn = zmena tokenov, nie komponentov.
2. **Logika nepatrí do stránok.** Stránky skladajú komponenty; prístup k dátam je v `lib/`, zmeny dát v server actions validovaných cez Zod.
3. **Model prístupu k dátam:**
   - Server: Drizzle (`db()`) sa pripája ako vlastník DB a **obchádza RLS**, takže každá server action musí najprv zavolať `requireUser()` / `requireRole()` a overiť vlastníctvo.
   - Prehliadač: verejný Supabase kľúč číta **iba oznamy** (Realtime v lobby) a vlastný profil, nič nezapisuje (`drizzle/0008_browser_access.sql`). Nová tabuľka je pre prehliadač zatvorená, kým ju migrácia výslovne neotvorí.
   - Rolu kontroluje každá stránka sama, nielen layout: Next môže pri navigácii vykresliť stránku bez neho.
4. **Zmeny schémy:** uprav `schema.ts` → `npm run db:generate` → commitni SQL. Zmeny politík idú do novej custom migrácie (`npx drizzle-kit generate --custom --name=...`).

## Dizajn

Dizajn sa volá **Zelený úsvit** a platí pre celú appku: čierna noc, písmo Inter, zelené pilulkové tlačidlá, tenké čiary a zelené svetlo za okrajom planéty. Farby sú v `src/styles/tokens.css`, scéna a pohyb v `src/styles/dawn.css`, značka a odpočet v `components/brand/dawn.tsx`. Všetky komponenty sú na `/design`.

## Ochrana prihlásenia

- Prihlasovací odkaz e-mailom má limit: 3 pokusy na e-mail a 20 na IP adresu za 10 minút. Počíta sa v databáze (tabuľka `rate_limits`), spoločne pre všetky inštancie; pri výpadku databázy v pamäti servera.
- Cloudflare Turnstile sa zapne, keď vyplníš `NEXT_PUBLIC_TURNSTILE_SITE_KEY` a `TURNSTILE_SECRET_KEY` v `.env.local`. Bez nich formulár funguje bez overenia.
- S `RESEND_API_KEY` a `EMAIL_FROM` posielame prihlasovací e-mail sami: je v ňom kód aj odkaz. SMTP v Supabase netreba nastavovať. Bez nich ho pošle Supabase, ktorý má veľmi nízky limit.
- Odkaz z e-mailu otvorí `/auth/confirm` a prihlási až tlačidlo, aby ho nespotreboval antivírus v pošte. Na kód je limit 8 pokusov na e-mail za 10 minút.

## Produkcia

Okrem kľúčov zo Supabase (vyššie) nastav vo Verceli:

- `CRON_SECRET`: denné mazanie starých údajov podľa zásad ochrany údajov (`vercel.json` → `/api/cron/retention`). Bez neho sa dá mazať iba ručne v `/admin`.
- `RESEND_API_KEY` a `EMAIL_FROM`: prihlasovacie kódy a všetky e-maily. Doménu najprv over v Resend → Domains.
- voliteľne `SENTRY_DSN` (hlásenie chýb servera bez osobných údajov), `DISCORD_WEBHOOK_URL` (oznamy aj do Discordu), `ANTHROPIC_API_KEY`, Turnstile kľúče.

Stav prevádzky: `GET /api/health` (200 / 503 podľa databázy).

## Roly

`participant < mentor < judge < organizer < admin`: vyššia rola zahŕňa nižšie (`lib/auth/roles.ts`). Rolu mení organizátor v `/admin/people` (Ľudia a roly): nikto nezmení vlastnú rolu, neprideľuje vyššiu, než má sám, a rolu iného organizátora mení iba admin. Prvého organizátora nastaví `npm run setup -- --organizer`.

**Hostiteľ nie je rola.** Je to účet priradený ku konkrétnemu hackathonu (tabuľka `hackathon_hosts`), inde je bežný účastník.

| Iba organizátor                                                  | Aj hostiteľ pri svojom hackathone                  |
| ---------------------------------------------------------------- | -------------------------------------------------- |
| založenie, kópia, typ (hlavný / hostovaný), priradenie hostiteľa | texty, termíny, kategórie, cena, organizátor       |
| zverejnenie a návrat do konceptu                                 | „Poslať na schválenie“, po zverejnení ďalšie fázy  |
| ľudia a roly, mazanie starých údajov                             | program, oznamy, tímy, účastníci, porota, výsledky |

Porotca, mentor a hostiteľ nesúťažia vo svojom hackathone, v inom môžu. Organizátori nesúťažia nikde.

## Admin

Každý hackathon má v `/admin` záložky Prehľad (fáza, čo ešte chýba, nový ročník), Nastavenie (údaje, termíny, kategórie), Program (agenda, mentoring), Tímy (premenovanie, odobratie člena, zrušenie, zámok odovzdaní), Účastníci a projekty, Oznamy a Hodnotenie (kritériá, porota, výsledky). Kategórie, body agendy, termíny mentoringu, oznamy a kritériá sa dajú upraviť aj zmazať, kategórie a kritériá aj presúvať. Kritérium, podľa ktorého už porota hodnotila, sa zmazať nedá. „Nový ročník“ skopíruje nastavenie, kategórie, kritériá a agendu a posunie termíny. Porotu a mentorov na stránke `/porota` spravuje `/admin/people`.

## Dokumentácia

- [docs/DEMO.md](docs/DEMO.md): ukážka so sprievodcom, krok za krokom
- [docs/SECURITY.md](docs/SECURITY.md): bezpečnostné pravidlá a ako ich kontrolovať
- [docs/LEGAL.md](docs/LEGAL.md): právne texty a čo treba doplniť pred otvorením registrácie

## Stav

Hotový je celý priebeh hackathonu: registrácia, tímy, odovzdanie, hodnotenie, výsledky, certifikáty, správa aj verejný prehľad.

Pred ostrým spustením ostáva:

- písomný súhlas Founder Institute s názvom a cenou,
- právne údaje a kontrola textov advokátom ([docs/LEGAL.md](docs/LEGAL.md)),
- vlastná doména, nasadenie na Vercel a overený odosielateľ e-mailov,
- skúška prihlásenia a nahrávania súborov na ostrom Supabase.

Známe obmedzenie: živé poradie sa obnovuje v pravidelných intervaloch, nie okamžite cez Realtime.

## Licencia

Projekt nemá licenciu, autorské práva ostávajú autorovi. Kód si môžeš pozrieť, na iné použitie si vypýtaj súhlas. Písmo Inter má vlastnú licenciu ([OFL](public/fonts/Inter-OFL.txt)).
