import { expect, test } from "@playwright/test";
import { LIVE } from "./helpers";

/**
 * Public event hub of one hackathon. Runs after 03: the demo hackathon is finished with published results,
 * Splátka 1st and Zelená Bratislava 2nd, so every tab has data. Anonymous visitor throughout.
 */
test.beforeEach(async ({ page }) => {
  await page.context().clearCookies();
});

test("event hub: všetky záložky sa načítajú", async ({ page }) => {
  await page.goto(`${LIVE}/event`);
  const tabs = page.getByRole("navigation", { name: "Event" });
  for (const [name, heading] of [
    ["Tímy", "Kto stavia"],
    ["Leaderboard", "Konečné poradie"],
    ["Projekty", "Čo sa postavilo"],
    ["Program", "Program"],
  ]) {
    await tabs.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(tabs.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
  }
});

test("tímy: filter kategórie a vyhľadávanie sa zapíšu do URL a prežijú reload", async ({ page }) => {
  await page.goto(`${LIVE}/event/teams`);
  await expect(page.getByRole("link", { name: "Zelená Bratislava" })).toBeVisible();

  await page.getByRole("group", { name: "Kategórie" }).getByRole("button", { name: "Biznis a peniaze" }).click();
  await expect(page.getByRole("link", { name: "Splátka" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Zelená Bratislava" })).toHaveCount(0);
  await expect(page).toHaveURL(/cat=/);

  await page.reload();
  await expect(page.getByRole("button", { name: /Biznis a peniaze/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "Zelená Bratislava" })).toHaveCount(0);

  await page.getByRole("button", { name: "Zrušiť filtre" }).click();
  await page.getByRole("searchbox").fill("figma"); // a skill of a Zelená Bratislava member
  await expect(page.getByRole("link", { name: "Zelená Bratislava" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Splátka" })).toHaveCount(0);
  await expect(page).toHaveURL(/q=figma/);
});

test("detail tímu ukazuje umiestnenie", async ({ page }) => {
  await page.goto(`${LIVE}/event/teams`);
  await page.getByRole("link", { name: "Splátka" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Splátka" })).toBeVisible();
  await expect(page.getByText("Umiestnenie")).toBeVisible();
  await expect(page.getByText("1.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Zdieľať" })).toBeVisible();
});

test("leaderboard: zoradenie podľa kritéria a filter kategórie", async ({ page }) => {
  await page.goto(`${LIVE}/event/leaderboard`);
  const table = page.getByRole("region", { name: /Živé poradie/ });
  await expect(table.getByRole("row").nth(1)).toContainText("Splátka");
  await expect(page.getByText("KONEČNÉ VÝSLEDKY")).toBeVisible();

  await table.getByRole("button", { name: /^Pitch/ }).click();
  await expect(page.getByText(/Zoradené podľa kritéria/)).toBeVisible();
  await expect(table.getByRole("columnheader", { name: /Pitch/ })).toHaveAttribute("aria-sort", "descending");

  await page.getByRole("group", { name: "Kategória" }).getByRole("button", { name: "Ľudia a planéta" }).click();
  await expect(table.getByRole("link", { name: "Zelená Bratislava" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Splátka" })).toHaveCount(0);
});

test("projekty: vyhľadávanie bez diakritiky", async ({ page }) => {
  await page.goto(`${LIVE}/event/projects`);
  await expect(page.getByRole("heading", { name: "Splátka" })).toBeVisible();
  await page.getByRole("searchbox").fill("zelena");
  await expect(page.getByRole("heading", { name: "Zelená Bratislava" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Splátka" })).toHaveCount(0);
});

test("program: stiahnutie celého programu do kalendára", async ({ page }) => {
  await page.goto(`${LIVE}/event/program`);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Celý program do kalendára (.ics)" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.ics$/);
});

test("na plátno: konečné poradie s víťazom, bez navigácie", async ({ page }) => {
  await page.goto(`${LIVE}/event/leaderboard`);
  await page.getByRole("link", { name: /Na plátno/ }).click();
  await expect(page).toHaveURL(/\/event\/present$/);
  await expect(page.getByText("Konečné poradie")).toBeVisible();
  const first = page.getByRole("listitem").first();
  await expect(first).toContainText("1.");
  await expect(first).toContainText("Splátka");
  await expect(page.getByRole("navigation", { name: "Event" })).toHaveCount(0);
});
