import { expect, test, type Page } from "@playwright/test";
import { acceptDialogs, LIVE, LIVE_ID, signInAs, signInWithEmail } from "./helpers";

const CRITERIA = ["Problém a trh", "Riešenie a prototyp", "Tím", "Pitch"];

async function scoreProject(page: Page, title: string, value: number) {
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

test("hodnotenie: fáza Hodnotí sa, porota, zverejnenie a spätná väzba pre tím", async ({ page }) => {
  // long multi-user flow: on a slow dev server it can exceed the default 120 s
  test.slow();
  acceptDialogs(page);

  await test.step("organizátorka prepne hackathon do fázy Hodnotí sa", async () => {
    await signInAs(page, "Zuzana Kráľová", `/admin/hackathons/${LIVE_ID}`);
    await page.getByLabel("Stav").selectOption({ label: "Hodnotí sa" });
    await page.getByRole("button", { name: "Zmeniť stav" }).click();
    await expect(page.getByRole("status")).toBeVisible();
  });

  await test.step("porotca ohodnotí dva projekty", async () => {
    await signInAs(page, "Peter Hudák", "/judge");
    await scoreProject(page, "Splátka", 8);

    // conflict of interest: the scores go away and the form is closed until it is taken back
    await page.goto("/judge/fi-bratislava-hackathon");
    await page.getByRole("link", { name: /Splátka/ }).click();
    await page.getByRole("button", { name: "Mám konflikt záujmov" }).click();
    await expect(page.getByRole("button", { name: "Zrušiť konflikt záujmov" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Uložiť hodnotenie" })).toHaveCount(0);
    await page.goto("/judge/fi-bratislava-hackathon");
    await expect(page.getByRole("link", { name: /Splátka/ })).toContainText("Konflikt záujmov");
    await page.getByRole("link", { name: /Splátka/ }).click();
    await page.getByRole("button", { name: "Zrušiť konflikt záujmov" }).click();
    await expect(page.getByRole("button", { name: "Uložiť hodnotenie" })).toBeVisible();

    await scoreProject(page, "Splátka", 8);
    await scoreProject(page, "Zelená Bratislava", 5);
  });

  await test.step("organizátorka zverejní výsledky", async () => {
    await signInAs(page, "Zuzana Kráľová", `/admin/hackathons/${LIVE_ID}/judging`);
    await page.getByRole("button", { name: "Zverejniť výsledky" }).click();
    await expect(page.getByRole("button", { name: "Zverejniť znova" })).toBeVisible();
  });

  await test.step("výsledky sú verejné", async () => {
    await page.context().clearCookies();
    await page.goto(`${LIVE}/results`);
    await expect(page.getByText("Splátka").first()).toBeVisible();
    await expect(page.getByText("Zelená Bratislava").first()).toBeVisible();

    // category winners: only scored projects compete, so unscored Raketa does not win "Technológie a AI"
    const winners = page.getByRole("region", { name: "Víťazi kategórií" });
    await expect(winners.getByText("Biznis a peniaze")).toBeVisible();
    await expect(winners.getByText("Ľudia a planéta")).toBeVisible();
    await expect(winners.getByText("Technológie a AI")).toHaveCount(0);
  });

  await test.step("galéria projektov je verejná a filtruje podľa kategórie", async () => {
    await page.goto(`${LIVE}/projects`);
    const splatka = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Splátka" }) });
    await expect(splatka.getByText("1. miesto")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Raketa" })).toBeVisible();
    await page
      .getByRole("navigation", { name: "Filter podľa kategórie" })
      .getByRole("link", { name: "Biznis a peniaze" })
      .click();
    await expect(page.getByRole("heading", { name: "Splátka" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Raketa" })).toHaveCount(0);
  });

  await test.step("víťazný tím vidí poradie a spätnú väzbu poroty", async () => {
    await signInWithEmail(page, "filip@demo.example", "Filip Šimko", `${LIVE}/submit`);
    const feedback = page.getByRole("region", { name: "Spätná väzba poroty" });
    await expect(feedback).toBeVisible();
    await expect(feedback.getByText("1. miesto")).toBeVisible();
  });
});
