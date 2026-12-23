import { expect, test, type Page } from "@playwright/test";
import { GUIDE_STEPS } from "../src/lib/demo/guide";

const CRITERIA = ["Problém a trh", "Riešenie a prototyp", "Tím", "Pitch"];

async function score(page: Page, title: string, value: number) {
  await page.goto("/judge/fi-bratislava-hackathon");
  await page.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  for (const name of CRITERIA) {
    const group = page.getByRole("group", { name, exact: true });
    await group
      .locator("label")
      .filter({ hasText: new RegExp(`^${value}$`) })
      .click();
  }
  await page.getByRole("button", { name: "Uložiť hodnotenie" }).click();
  await expect(page.getByRole("status")).toBeVisible();
}

/** What the presenter does on each step of the guide, in the order of GUIDE_STEPS. */
const actions: Record<string, (page: Page) => Promise<void>> = {
  Web: async (page) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  },
  Registrácia: async (page) => {
    await page.getByLabel(/Súťažné podmienky a Kódex správania/).check();
    await page.getByLabel(/Beriem na vedomie spracúvanie osobných údajov/).check();
    await page.getByLabel("Potvrdzujem, že mám aspoň 18 rokov.").check();
    await page.getByRole("button", { name: "Zaregistrovať sa" }).click();
    await expect(page.getByText("Registrácia potvrdená")).toBeVisible();
  },
  Tím: async (page) => {
    await page.getByRole("button", { name: "Prijať" }).click();
    await expect(page.getByText("Žiadosti o vstup")).toHaveCount(0);
  },
  Odovzdanie: async (page) => {
    const checklist = page.getByRole("region", { name: "Čo odovzdať" });
    await expect(checklist.getByText("Do odovzdania chýba: 1")).toBeVisible();
    await page.getByLabel(/^Demo/).fill("https://example.com");
    await expect(checklist.getByText("Všetko povinné je hotové, môžete odovzdať.")).toBeVisible();
    await page.getByLabel(/Potvrdzujem, že projekt vznikol/).check();
    await page.getByRole("button", { name: "Odoslať projekt →" }).click();
    await expect(page.getByRole("button", { name: "Stiahnuť odovzdanie" })).toBeVisible();
  },
  "Event naživo": async (page) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  },
  "Spustenie hodnotenia": async (page) => {
    await page.getByLabel("Stav").selectOption({ label: "Hodnotí sa" });
    await page.getByRole("button", { name: "Zmeniť stav" }).click();
    await expect(page.getByRole("status")).toBeVisible();
  },
  Porota: async (page) => {
    await score(page, "Paprika", 9);
    await score(page, "Splátka", 7);
    await score(page, "Zelená Bratislava", 6);
  },
  "Leaderboard na plátno": async (page) => {
    await expect(page.getByText("Paprika").first()).toBeVisible();
  },
  "Vyhlásenie výsledkov": async (page) => {
    await page.getByRole("button", { name: "Zverejniť výsledky" }).click();
    await expect(page.getByRole("button", { name: "Zverejniť znova" })).toBeVisible();
  },
  Výsledky: async (page) => {
    await expect(page.getByText("Paprika").first()).toBeVisible();
  },
  Certifikát: async (page) => {
    await page
      .getByRole("link", { name: /Certifikát/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/certifikat\//);
    await expect(page.getByText("Jana Nováková").first()).toBeVisible();
  },
};

test("generálka: celý príbeh cez sprievodcu", async ({ page }, info) => {
  page.on("dialog", (dialog) => void dialog.accept());
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const guide = page.getByRole("complementary", { name: "Sprievodca ukážkou" });

  await page.goto("/");
  for (const [i, step] of GUIDE_STEPS.entries()) {
    await test.step(`${i + 1}. ${step.title}`, async () => {
      await expect(guide.getByRole("combobox")).toHaveValue(String(i));
      await expect(page).toHaveURL((url) => url.pathname === step.path);
      await page.screenshot({ path: info.outputPath(`${String(i + 1).padStart(2, "0")}-pred.png`) });
      await actions[step.title](page);
      await page.screenshot({ path: info.outputPath(`${String(i + 1).padStart(2, "0")}-po.png`) });
      if (i < GUIDE_STEPS.length - 1) await guide.getByRole("button", { name: "Ďalší krok →" }).click();
    });
  }

  await test.step("Odznova vráti dáta na začiatok", async () => {
    await guide.getByRole("button", { name: "Odznova" }).click();
    await expect(guide.getByRole("combobox")).toHaveValue("0");
    await expect(page).toHaveURL(/:\d+\/$/);
    await guide.getByRole("combobox").selectOption("2");
    await expect(page.getByRole("button", { name: "Prijať" })).toBeVisible();
  });
  expect(errors).toEqual([]);
});
