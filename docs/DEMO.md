# Ukážka so sprievodcom

Celý hackathon od registrácie po certifikát, asi 10 minút. Beží na tvojom počítači s vymyslenými dátami: bez internetu, bez účtov a hesiel, neposiela e-maily a nedotkne sa ostrej databázy.

## Príprava

```powershell
npm run demo:build
```

```powershell
npm run demo:check
```

Prvý príkaz pripraví ukážku (potrebuje internet). Druhý ju celú sám prekliká, na konci musia všetky testy prejsť. Po zmene kódu sa ukážka pripraví znova sama pri `npm run demo`, kontrolu spusti znova ty.

## Spustenie

```powershell
npm run demo
```

Otvor http://localhost:3130. Každé spustenie začína s čerstvými dátami. Dole je lišta sprievodcu: povie, kto si a na čo kliknúť. **Ďalší krok →** ťa sám prihlási ako správnu osobu.

| #   | Krok                  | Kto        | Klikneš                                                                         |
| --- | --------------------- | ---------- | ------------------------------------------------------------------------------- |
| 1   | Web                   | návštevník | nič                                                                             |
| 2   | Registrácia           | Eva        | podmienky a vek, „Zaregistrovať sa“                                             |
| 3   | Tím                   | Jana       | „Prijať“ pri Tomášovi                                                           |
| 4   | Odovzdanie            | Jana       | odkaz na demo (napr. `https://example.com`), potvrdenie dole, „Odoslať projekt“ |
| 5   | Event naživo          | návštevník | pozri záložky                                                                   |
| 6   | Spustenie hodnotenia  | Zuzana     | Stav „Hodnotí sa“, „Zmeniť stav“                                                |
| 7   | Porota                | Peter      | oboduj 2 až 3 projekty                                                          |
| 8   | Leaderboard na plátno | návštevník | kláves F                                                                        |
| 9   | Vyhlásenie            | Zuzana     | „Zverejniť výsledky“                                                            |
| 10  | Výsledky              | návštevník | nič                                                                             |
| 11  | Certifikát            | Jana       | „Certifikát“                                                                    |

## Keby niečo

- **Málo času:** kroky 1, 5, 6, 7, 8, 9, 10. Na ľubovoľný skočíš výberom vľavo v lište.
- **Pokazil si to:** **Odznova** vráti dáta na začiatok, netreba reštart.
- **Lišta prekáža:** **Skryť**, vráti ju tlačidlo vpravo dole.
- **Nejde spustiť:** ukážka už beží v inom okne (port 3130).

Ľudia aj projekty v ukážke sú vymyslení. Aj AI zhrnutie projektu je v nej iba vzorový text.
