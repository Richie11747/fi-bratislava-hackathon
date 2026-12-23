import { expect, test } from "@playwright/test";
import { LIVE, LIVE_ID, signInAs } from "./helpers";

/** Organizer sets the Discord invite; participants see it in the lobby, visitors in the event hub. */
test("discord: iba platná pozvánka, potom viditeľná v lobby aj v hube", async ({ page }) => {
  await signInAs(page, "Zuzana Kráľová", `/admin/hackathons/${LIVE_ID}/settings`);
  const field = page.getByLabel("Discord pozvánka");
  const save = page.getByRole("button", { name: "Uložiť", exact: true });

  await field.fill("https://discord.gg.evil.com/x");
  await save.click();
  await expect(page.getByText("Zadaj pozvánku na Discord")).toBeVisible();

  await field.fill("https://discord.gg/fibratislava");
  await save.click();
  await expect(page.getByRole("status")).toBeVisible();

  await signInAs(page, "Jana Nováková", `${LIVE}/lobby`);
  await expect(page.getByRole("link", { name: /Pripojiť sa na Discord/ })).toHaveAttribute(
    "href",
    "https://discord.gg/fibratislava",
  );

  await page.context().clearCookies();
  await page.goto(`${LIVE}/event`);
  await expect(page.getByRole("link", { name: /^Discord/ })).toHaveAttribute(
    "href",
    "https://discord.gg/fibratislava",
  );
});
