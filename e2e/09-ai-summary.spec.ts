import { expect, test } from "@playwright/test";
import { LIVE } from "./helpers";

/**
 * After test 01 the team "Raketa E2E" submitted "Raketa"; the submit scheduled a summary in the
 * background (demo mode without an API key: a labelled sample). Results are published by test 03,
 * so the public gallery shows it.
 */
test("AI zhrnutie vznikne automaticky po odovzdaní a je v galérii", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto(`${LIVE}/projects`);
  const raketa = page
    .locator("li, article")
    .filter({ has: page.getByRole("heading", { name: "Raketa" }) })
    .first();
  await expect(raketa.getByRole("region", { name: "Ukážkové zhrnutie" })).toBeVisible();
  await expect(raketa.getByText(/Prototyp z e2e testu/).first()).toBeVisible();
});
