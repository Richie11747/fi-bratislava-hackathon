import { expect, test } from "@playwright/test";
import { LIVE, signInAs, signInWithEmail } from "./helpers";

/** The seed gave Jana the newsletter consent; a new person has no registration, so no section either. */
test("súhlasy: v profile sa dajú udeliť aj odvolať", async ({ page }) => {
  const newsletter = page.getByLabel(/novinky o ďalších hackathonoch/).first();
  const save = page.getByRole("button", { name: "Uložiť súhlasy" }).first();

  await signInWithEmail(page, "consent@demo.example", "Súhlasná Osoba", "/dashboard");
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "Súhlasy", exact: true })).toHaveCount(0);

  await signInAs(page, "Jana Nováková", "/profile");
  await expect(newsletter).toBeChecked();
  await newsletter.uncheck();
  await save.click();
  await expect(page.getByText("Súhlasy uložené.")).toBeVisible();
  await page.reload();
  await expect(newsletter).not.toBeChecked();
  await newsletter.check();
  await save.click();
  await expect(page.getByText("Súhlasy uložené.")).toBeVisible();
  await page.reload();
  await expect(newsletter).toBeChecked();
});

test("porotca sa nemôže registrovať do súťaže", async ({ page }) => {
  await signInAs(page, "Peter Hudák", "/judge");
  await page.goto(LIVE);
  await expect(page.getByRole("button", { name: "Zaregistrovať sa" })).toHaveCount(0);
});
