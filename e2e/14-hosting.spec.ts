import { expect, test } from "@playwright/test";
import { LIVE_ID, signInAs, signInWithEmail } from "./helpers";

/** A hosted hackathon from the draft to the first participant, with every person doing only their part. */

const HOST = ["mila.host@example.com", "Mila Hostiteľská"] as const;
const TITLE = "Hackathon pre susedov";
const PAGE = "/hackathons/hackathon-pre-susedov";

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 16);

test("hostovaný hackathon: založenie, príprava, zverejnenie a registrácia", async ({ page }) => {
  // long multi-user flow: on a slow dev server it can exceed the default time
  test.slow();
  page.on("dialog", (dialog) => void dialog.accept());

  await test.step("hostiteľ sa raz prihlási, organizátorka mu založí hackathon", async () => {
    await signInWithEmail(page, ...HOST);
    await signInAs(page, "Zuzana Kráľová", "/admin");
    await page.getByLabel("Názov").fill(TITLE);
    await page.getByRole("button", { name: "Vytvoriť" }).click();
    await page.waitForURL(/\/admin\/hackathons\/[0-9a-f-]{36}$/);
    await page.getByLabel("Typ").selectOption("hosted");
    await page.getByRole("button", { name: "Uložiť typ" }).click();
    await expect(page.getByText("Typ uložený.")).toBeVisible();
    await page.getByLabel(/E-mail/).fill(HOST[0]);
    await page.getByRole("button", { name: "Pridať hostiteľa" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: HOST[0] })).toBeVisible();
  });

  const admin = await test.step("hostiteľ vidí iba svoj hackathon a vyplní ho", async () => {
    await signInWithEmail(page, ...HOST, "/admin");
    await expect(page.getByRole("heading", { level: 1, name: "Moje hackathony" })).toBeVisible();
    await expect(page.getByText("Skúšobný event")).toHaveCount(0);
    await expect(page.getByText("Nový hackathon")).toHaveCount(0);
    await page.getByRole("link", { name: new RegExp(TITLE) }).click();
    await page.waitForURL(/\/admin\/hackathons\/[0-9a-f-]{36}$/);
    const address = new URL(page.url()).pathname;

    // the draft can't go out half empty
    await page.getByRole("button", { name: "Poslať na schválenie" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Najprv doplň v Nastavení" })).toBeVisible();

    await page.goto(`${address}/settings`);
    await page.getByLabel("Registrácia do").fill(inDays(5));
    await page.getByLabel("Štart").fill(inDays(6));
    await page.getByLabel("Deadline odovzdania").fill(inDays(7));
    await page.getByLabel("Meno hostiteľa").fill("Mila Hostiteľská");
    await page.getByLabel("Meno alebo firma").fill("Mila Hostiteľská");
    await page.getByLabel("Sídlo alebo adresa").fill("Ukážková 5, Košice");
    await page.getByLabel("Kontaktný e-mail").fill("mila@example.com");
    await page.getByRole("button", { name: "Uložiť", exact: true }).first().click();
    await expect(page.getByRole("status").first()).toBeVisible();

    await page.goto(address);
    await page.getByRole("button", { name: "Poslať na schválenie" }).click();
    await expect(page.getByText(/Na schválenie poslané/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Zmeniť stav" })).toHaveCount(0);
    return address;
  });

  await test.step("k cudziemu hackathonu sa nedostane", async () => {
    for (const path of [`/admin/hackathons/${LIVE_ID}`, "/admin/people"]) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/dashboard\?error=forbidden/);
    }
  });

  await test.step("kým ho nezverejníme, verejnosť ho nevidí", async () => {
    await page.context().clearCookies();
    await page.goto(PAGE);
    await expect(page.getByRole("heading", { name: TITLE })).toHaveCount(0);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: /Vyhraj hackathon/ })).toBeVisible();
    await expect(page.getByText(TITLE)).toHaveCount(0);
  });

  await test.step("organizátorka ho zverejní", async () => {
    await signInAs(page, "Zuzana Kráľová", "/admin");
    await expect(page.getByText("Čaká na schválenie")).toBeVisible();
    await page.goto(admin);
    await page.getByLabel("Stav").selectOption("registration");
    await page.getByRole("button", { name: "Zmeniť stav" }).click();
    await expect(page.getByRole("status")).toBeVisible();
  });

  await test.step("účastník sa zaregistruje cez odkaz", async () => {
    await signInWithEmail(page, "peto.susedia@example.com", "Peťo Sused");
    // the home page shows only the main hackathon, this one is reached by its link
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 2, name: "FI Bratislava Hackathon" })).toBeVisible();
    await expect(page.getByText(TITLE)).toHaveCount(0);
    await page.goto(PAGE);
    await expect(page.getByText(/vidí aj hostiteľ Mila Hostiteľská/)).toBeVisible();
    await page.getByLabel(/Súťažné podmienky a Kódex správania/).check();
    await page.getByLabel(/Beriem na vedomie spracúvanie osobných údajov/).check();
    await page.getByLabel("Potvrdzujem, že mám aspoň 18 rokov.").check();
    await page.getByRole("button", { name: "Zaregistrovať sa" }).click();
    await expect(page.getByText("Registrácia potvrdená")).toBeVisible();

    await page.goto("/sutazne-podmienky?hackathon=hackathon-pre-susedov");
    await expect(page.getByText(/Ukážková 5, Košice/)).toBeVisible();
  });

  await test.step("hostiteľ vidí registráciu, do vlastného hackathonu sa prihlásiť nemôže", async () => {
    await signInWithEmail(page, ...HOST);
    await page.goto(`${admin}/participants`);
    await expect(page.getByText("Peťo Sused").first()).toBeVisible();
    await page.goto(PAGE);
    await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
    await expect(page.getByRole("button", { name: "Zaregistrovať sa" })).toHaveCount(0);
  });
});
