import { expect, test } from "@playwright/test";
import { LIVE, signInWithEmail } from "./helpers";

/**
 * Profile links: whatever form people type is saved as one canonical https URL, a look-alike site is refused,
 * and the links show next to the person in the event hub (Jana's GitHub is linked in the demo, so it is verified).
 */
test("odkazy v profile: uložia sa ako URL a ukážu sa pri tíme", async ({ page }) => {
  await signInWithEmail(page, "marek@demo.example", "Marek Horváth", "/profile");

  await page.getByLabel("GitHub").fill("https://github.evil.com/marek");
  await page.getByRole("button", { name: "Uložiť profil" }).click();
  await expect(page.getByText("Zadaj GitHub používateľa alebo odkaz na github.com/…")).toBeVisible();

  await page.getByLabel("GitHub").fill("@marek-demo");
  await page.getByLabel("LinkedIn").fill("linkedin.com/in/marek-demo?utm_source=x");
  await page.getByLabel("Web alebo portfólio").fill("portfolio.example.com/marek");
  await page.getByRole("button", { name: "Uložiť profil" }).click();
  await expect(page.getByText("Profil uložený.")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("GitHub")).toHaveValue("https://github.com/marek-demo");
  await expect(page.getByLabel("LinkedIn")).toHaveValue("https://www.linkedin.com/in/marek-demo");
  await expect(page.getByLabel("Web alebo portfólio")).toHaveValue("https://portfolio.example.com/marek");

  await page.goto(`${LIVE}/event/teams`);
  await page
    .getByRole("link", { name: /Paprika AI/ })
    .first()
    .click();
  const marek = page.getByRole("listitem").filter({ hasText: "Marek Horváth" });
  await expect(marek.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/marek-demo");
  await expect(marek.getByRole("link", { name: "portfolio.example.com/marek" })).toHaveAttribute(
    "rel",
    "noopener noreferrer",
  );
  const jana = page.getByRole("listitem").filter({ hasText: "Jana Nováková" });
  await expect(jana.getByText("✓ overený")).toBeVisible();
  await expect(marek.getByText("✓ overený")).toHaveCount(0);
});

test("počas eventu sú pravidlá a nahlásenie problému vždy po ruke", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto(`${LIVE}/event`);
  const bar = page.getByRole("navigation", { name: "Pravidlá eventu" });
  for (const name of ["Súťažné podmienky", "Kódex správania", "Ochrana údajov", "Nahlásiť problém"]) {
    await expect(bar.getByRole("link", { name })).toBeVisible();
  }
  await page.goto(`${LIVE}/event/program`);
  await expect(page.getByText(/Časy: bratislavský čas/)).toBeVisible();
});
