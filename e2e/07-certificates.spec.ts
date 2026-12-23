import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signInAs } from "./helpers";

/**
 * Certificates. Jana's team Lekárnik placed 2nd in the finished demo hackathon (Skúšobný ročník),
 * so her dashboard links a certificate. The link is shareable: it opens without signing in.
 */
test("certifikát: z dashboardu, zdieľateľný bez prihlásenia, prístupný", async ({ page }) => {
  await signInAs(page, "Jana Nováková");
  const link = page.getByRole("link", { name: "Certifikát" });
  await expect(link).toHaveCount(1); // only the finished hackathon, not the live one
  await link.click();

  const sheet = page.getByRole("article", { name: /Certifikát: Jana Nováková, Skúšobný ročník/ });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("2. miesto")).toBeVisible();
  await expect(sheet.getByText(/Projekt: Lekárnik/)).toBeVisible();

  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);

  const url = page.url();
  await page.context().clearCookies();
  await page.goto(url);
  await expect(page.getByRole("article", { name: /Jana Nováková/ })).toBeVisible();
});

test("certifikát: neplatné alebo cudzie id je 404", async ({ page }) => {
  for (const id of ["nie-je-uuid", "00000000-0000-4000-a000-000000000099"]) {
    const res = await page.goto(`/certifikat/${id}`);
    expect(res?.status()).toBe(404);
  }
});
