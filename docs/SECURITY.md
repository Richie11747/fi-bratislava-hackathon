# Bezpečnosť: ako to kontrolovať a meniť

Všetky pravidlá sú v jednom súbore: **`src/lib/security/access-policy.ts`**.
Testy nepoznajú žiadnu funkciu podľa mena (tímy, prihlášky, hodnotenie…). Stránky, API adresy a serverové akcie si nájdu samy, takže nová funkcia je pokrytá hneď, ako ju pridáš.

## Spustenie

| Príkaz                  | Čo spraví                                                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run security`      | Známe zraniteľnosti v balíčkoch, statická kontrola celého kódu, čo smie verejný Supabase kľúč v databáze, tajomstvá v súboroch pre prehliadač (po builde). Asi 30 s.                                                |
| `npm run security:full` | Navyše **každá adresa × každá rola** na lokálnom demo serveri (aj obídenie layoutu, e-maily na verejných stránkach, cron bez tajomstva, hlavičky, presmerovanie po prihlásení) a Semgrep (OWASP Top 10). Asi 4 min. |

Semgrep: `pip install semgrep` (alebo cesta v `SEMGREP_BIN`). Bez neho sa krok preskočí. Príkaz končí kódom 1, keď niečo zlyhá, takže sa dá dať do CI.

## Keď pridáš…

- **Novú stránku alebo API adresu:** pod `/admin`, `/judge`, `/dashboard`, `/profile` a `/join` je chránená automaticky. Inde test spadne s hláškou „pridaj pravidlo pre …“. Dopíš jeden riadok do `ACCESS_RULES` (`public` / `user` / `judge` / `host` / `organizer` / `secret`).
- **Stránku alebo akciu v správe hackathonu:** `requireHackathonManager(id)` alebo `adminContext(id)` pustí organizátora a hostiteľa toho hackathonu. Čo hostiteľ nesmie (zverejniť, zmeniť typ, priradiť ľudí), použije `organizerContext(id)`.
- **Chránenú stránku:** musí sama zavolať `requireUser` / `requireRole` / `getSessionUser`, aj cez vlastný pomocník (test ho nájde aj v inom súbore). Kontrola iba v `layout.tsx` nestačí, lebo Next vie stránku vykresliť bez layoutu.
- **Serverovú akciu (`"use server"`):** každá exportovaná funkcia je verejný endpoint. Musí overiť volajúceho, alebo ju zapíš do `PUBLIC_ACTIONS` aj s dôvodom.
- **Nové tajomstvo (API kľúč):** pridaj jeho názov do `SERVER_SECRETS`. Test ustráži, aby ho nečítal kód pre prehliadač, a `npm run security` hľadá jeho hodnotu v zostavených súboroch (hodnotu nikdy nevypíše).
- **Novú tabuľku:** prehliadač k nej nemá prístup, kým ho migrácia výslovne nepovolí (`drizzle/0008_browser_access.sql`). Test `src/lib/db/browser-access.test.ts` zlyhá, ak sa niečo otvorí navyše.
- **Novú rolu:** doplň ju do `Caller` v `access-policy.ts` a demo osobu do `PERSONAS` v `e2e/11-security.spec.ts`.

## Výnimky

Rizikové vzory (`dangerouslySetInnerHTML`, `sql.raw`, `eval`, `target="_blank"` bez `rel`) sú zakázané v celom `src/`. Výnimku zapíš do `RISKY_PATTERNS` aj s dôvodom.

## Čo testy nepokrývajú

- **Pravidlá vo vnútri povolenej stránky**, napríklad „člen tímu mení iba svoj tím“. Na to sú scenáre v `e2e/` a testy `src/lib/actions/participation.test.ts` a `hosting.test.ts` (hostiteľ A sa nedostane k hackathonu B).
- **Ostrý Supabase** (prihlásenie, úložisko, oprávnenia na skutočnom projekte). Testy bežia na demo dátach. Po nasadení treba ručne vyskúšať prihlásenie a nahranie súboru.
