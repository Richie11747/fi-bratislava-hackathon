# Právne veci

Texty na webe sú pracovný návrh, nie právna rada. Kým nie sú doplnené všetky údaje, neplatia a web to na každom dokumente uvádza. Pred spustením ich musí skontrolovať advokát.

Právne sú na webe dve strany:

- **Prevádzkovateľ** webu (Sparke): `src/lib/legal.ts`, platí pre celý web.
- **Organizátor** konkrétneho hackathonu: vypĺňa sa v Admin → hackathon → Nastavenie. Sparke iba prevádzkuje web, preto musí byť organizátor vyplnený. Bez neho sa hackathon nedá zverejniť.

## Čo je na webe

| Vec                                                                                                                | Kde                             |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| Súťažné podmienky (organizátor, cena, termíny, kritériá a povinné položky sa berú z nastavení hackathonu)          | `/sutazne-podmienky`            |
| Podmienky používania: kto web prevádzkuje, účet, povinnosti organizátora                                           | `/podmienky-pouzivania`         |
| Zásady ochrany osobných údajov                                                                                     | `/ochrana-udajov`               |
| Kódex správania                                                                                                    | `/kodex-spravania`              |
| Cookies (len nevyhnutné, preto bez lišty)                                                                          | `/cookies`                      |
| Registrácia: povinné podmienky, potvrdenie zásad ochrany údajov a 18+, zvlášť dobrovoľné súhlasy, nič predvyplnené | stránka hackathonu              |
| Potvrdenie o odovzdaní s presným časom prijatia (e-mail celému tímu)                                               | odovzdanie projektu             |
| Časy programu s časovým pásmom (bratislavský čas, CET/CEST)                                                        | program, agenda, lobby          |
| Odkazy na pravidlá, kódex, ochranu údajov a „Nahlásiť problém“ počas eventu                                        | spodná lišta lobby a hubu       |
| Zmena a odvolanie súhlasov, export a zmazanie údajov                                                               | `/profile`                      |
| Kto dal aký súhlas                                                                                                 | Admin → Účastníci, aj v CSV     |
| Konflikt záujmov porotcu: zmaže jeho body a projekt už nehodnotí                                                   | detail projektu v porote        |
| Porotca, mentor a hostiteľ nesúťažia vo svojom hackathone, organizátor nikde                                       | registrácia, Admin → Hodnotenie |

## Doplň pred otvorením registrácie

Údaje webu sa dopĺňajú v `src/lib/legal.ts` (e-mail v premennej `NEXT_PUBLIC_CONTACT_EMAIL`). Kým niečo chýba, dokumenty majú hore „Návrh, zatiaľ neplatí“ a admin vidí zoznam.

- [ ] Prevádzkovateľ webu: názov, sídlo, IČO, register.
- [ ] Pri každom hackathone (Nastavenie): organizátor a podmienky ceny, teda hodnota v €, pre koľko ľudí a dokedy ju víťaz dostane.
- [ ] Dokedy porota rozhodne (`juryDecides`). Vyhlásenie verejnej súťaže to musí obsahovať (§ 847 Občianskeho zákonníka).
- [ ] Odkiaľ sa dá súťažiť, nástroj na hovory, hosting, kontakt na nahlásenie, dátum platnosti.
- [ ] Kontrola všetkých textov advokátom.
- [ ] Partneri, ak budú. Súhlas „Partneri“ sa ukáže až s ich menami, inak by nebol platný.
- [ ] Písomný súhlas Founder Institute s názvom, cenou a úlohou organizátora. Potom `FI_APPROVED = true` v `src/lib/brand.ts`.
- [ ] Pri hackathone s vlastným hostiteľom dohoda o tom, kto zodpovedá za súťaž, cenu a údaje účastníkov.
- [ ] Zmluvy o spracúvaní údajov so službami zo zásad (Supabase, hosting, Resend, Cloudflare, Discord, Anthropic). Až budú všetky, `processorContracts = true` v `src/lib/legal.ts`; dovtedy zásady netvrdia, že existujú.

Kým nie je hotové všetko a `FI_APPROVED` nie je `true`, ostrý web nikoho nezaregistruje, ani keď je hackathon zverejnený (`src/lib/hackathon/launch.ts`). V demo režime registrácia funguje.

Po zmene podmienok alebo kódexu zvýš `LEGAL.version`, ukladá sa ku každej registrácii.

## Robí človek, nie web

- **Pred:** porotcovia vedia o konflikte záujmov, aspoň 2 moderátori na Discorde, záložný kanál, pravidlá pripnuté. Exporty (registrácie, projekty) vidia organizátori a hostiteľ daného hackathonu, preto tieto práva daj len tým, ktorí ich naozaj potrebujú.
- **Súhlas so záznamom ostáva dobrovoľný:** súhlas, bez ktorého sa nedá zúčastniť, by podľa GDPR nebol slobodný, a teda ani platný. Kto ho nedal, môže súťažiť, len nesmie byť na zverejnenom videu.
- **Počas:** na začiatku hovoru oznámiť nahrávanie, viesť záznam incidentov.
- **Po:** víťazom potvrdenie o cene a hodnote, poskytovateľovi ceny iba údaje víťazov. Kto nemá súhlas „Záznamy“, nesmie byť na zverejnenom videu.
- **Po 3 mesiacoch:** web zmaže registrácie (aj certifikáty) a tímy, ktoré nevyhrali, sám, raz denne cez `/api/cron/retention` (treba nastaviť `CRON_SECRET` vo Verceli), alebo ručne v admine („Uchovávanie údajov“). Víťazné tímy zmaže po 5 rokoch, vybavené žiadosti hostiteľov po roku.
- **Únik údajov:** nahlásiť úradu do 72 hodín.
