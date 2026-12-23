import { expect, test } from "@playwright/test";
import { LIVE, signInAs } from "./helpers";

// Seed: Tomáš (registered, no team) has a pending request to join Jana's team Paprika AI.
test("líderka prijme žiadosť o vstup do tímu", async ({ page }) => {
  await test.step("Jana vidí žiadosť a prijme ju", async () => {
    await signInAs(page, "Jana Nováková", `${LIVE}/team`);
    const requests = page.locator("section").filter({ hasText: "Žiadosti o vstup" });
    await expect(requests.getByText("Tomáš Baláž")).toBeVisible();
    await requests.getByRole("button", { name: "Prijať" }).click();
    await expect(page.getByText("Žiadosti o vstup")).toHaveCount(0);
    await expect(page.getByText("Tomáš Baláž")).toBeVisible();
  });

  await test.step("Tomáš je teraz v tíme Paprika AI", async () => {
    await signInAs(page, "Tomáš Baláž", `${LIVE}/team`);
    await expect(page.getByRole("heading", { name: "Paprika AI" })).toBeVisible();
  });
});

test("tím si rezervuje mentora a vidí odkaz na hovor", async ({ page }) => {
  page.on("dialog", (dialog) => void dialog.accept());

  await test.step("Jana rezervuje prvý voľný termín", async () => {
    await signInAs(page, "Jana Nováková", `${LIVE}/lobby`);
    const mentoring = page.getByRole("region", { name: "Mentoring" });
    await mentoring.getByRole("button", { name: "Rezervovať" }).first().click();
    await expect(mentoring.getByText("Váš termín")).toBeVisible();
    await expect(mentoring.getByRole("link", { name: /Pripojiť sa na hovor/ })).toBeVisible();
    // one upcoming booking per team: no more booking buttons
    await expect(mentoring.getByRole("button", { name: "Rezervovať" })).toHaveCount(0);
  });

  await test.step("člen tímu vidí ten istý termín, iný tím odkaz nevidí", async () => {
    await signInAs(page, "Tomáš Baláž", `${LIVE}/lobby`);
    await expect(page.getByRole("region", { name: "Mentoring" }).getByText("Váš termín")).toBeVisible();
    await signInAs(page, "Eva Mrázová", `${LIVE}/lobby`);
    const other = page.getByRole("region", { name: "Mentoring" });
    await expect(other.getByText("Váš termín")).toHaveCount(0);
    await expect(other.getByRole("link", { name: /Pripojiť sa na hovor/ })).toHaveCount(0);
  });

  await test.step("Jana rezerváciu zruší", async () => {
    await signInAs(page, "Jana Nováková", `${LIVE}/lobby`);
    const mentoring = page.getByRole("region", { name: "Mentoring" });
    await mentoring.getByRole("button", { name: "Zrušiť rezerváciu" }).click();
    await expect(mentoring.getByText("Váš termín")).toHaveCount(0);
    await expect(mentoring.getByRole("button", { name: "Rezervovať" }).first()).toBeVisible();
  });
});
