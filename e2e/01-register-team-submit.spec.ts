import { expect, test } from "@playwright/test";
import { LIVE, registerForLive, signInAs, signInWithEmail } from "./helpers";

test("galéria projektov je pred vyhlásením výsledkov zatvorená", async ({ page }) => {
  await page.goto(`${LIVE}/projects`);
  await expect(page.getByText("Galéria sa otvorí po vyhlásení výsledkov.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Splátka" })).toHaveCount(0);
});

test("registrácia, vlastný tím, pozvánka kódom a odovzdanie projektu", async ({ page }) => {
  // long multi-user flow: on a slow dev server it can exceed the default 120 s
  test.slow();
  await test.step("Eva sa zaregistruje a založí tím", async () => {
    await signInAs(page, "Eva Mrázová");
    await registerForLive(page);

    await page.goto(`${LIVE}/team`);
    await page.getByLabel("Názov tímu").fill("Raketa E2E");
    await page.getByLabel("Kategória").selectOption({ label: "Technológie a AI" });
    await page.getByRole("button", { name: "Vytvoriť tím" }).click();
    await expect(page.getByRole("heading", { name: "Raketa E2E" })).toBeVisible();
  });

  await test.step("sama projekt odovzdať nemôže (tím musí mať aspoň 2 ľudí)", async () => {
    await page.goto(`${LIVE}/submit`);
    await page.getByLabel("Názov projektu").fill("Raketa");
    await page.getByLabel("Repozitár").fill("https://github.com/example/raketa");
    await page.getByLabel("Jednou vetou").fill("Prototyp z e2e testu.");
    await page.getByLabel(/Potvrdzujem, že projekt vznikol/).check();
    await page.getByRole("button", { name: "Odoslať projekt →" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Tím musí mať aspoň 2 členov." })).toBeVisible();
  });

  const inviteCode = await test.step("Eva si prečíta kód pozvánky", async () => {
    await page.goto(`${LIVE}/team`);
    const link = await page.getByText(/\/join\/[A-Z0-9]+$/).textContent();
    const code = link?.split("/join/")[1]?.trim();
    expect(code).toMatch(/^[A-Z0-9]{6,}$/);
    return code!;
  });

  await test.step("nová účastníčka sa zaregistruje a pridá sa cez odkaz s kódom", async () => {
    await signInWithEmail(page, "nina.e2e@example.com", "Nina Testová");
    await registerForLive(page);
    await page.goto(`/join/${inviteCode}`);
    await page.getByRole("button", { name: "Pridať sa do tímu" }).click();
    await expect(page.getByRole("heading", { name: "Raketa E2E" })).toBeVisible();
    await expect(page.getByText("Eva Mrázová")).toBeVisible();
  });

  await test.step("Eva projekt odovzdá", async () => {
    await signInAs(page, "Eva Mrázová", `${LIVE}/submit`);
    await page.getByLabel("Názov projektu").fill("Raketa");
    await page.getByLabel("Repozitár").fill("https://github.com/example/raketa");
    await page.getByLabel("Jednou vetou").fill("Prototyp z e2e testu.");
    await page.getByLabel(/Potvrdzujem, že projekt vznikol/).check();

    // the organizers require a demo: the checklist says so and the server refuses the submit
    const checklist = page.getByRole("region", { name: "Čo odovzdať" });
    await expect(checklist.getByText("Do odovzdania chýba: 1")).toBeVisible();
    await page.getByRole("button", { name: "Odoslať projekt →" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Do odovzdania chýba: Funkčné demo." })).toBeVisible();
    await expect(page.getByLabel("Názov projektu")).toHaveValue("Raketa");

    await page.getByLabel(/^Demo/).fill("https://example.com");
    await expect(checklist.getByText("Všetko povinné je hotové, môžete odovzdať.")).toBeVisible();
    await page.getByLabel(/Potvrdzujem, že projekt vznikol/).check();
    await page.getByRole("button", { name: "Odoslať projekt →" }).click();
    await expect(page.getByRole("button", { name: "Uložiť a odovzdať →" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Stiahnuť odovzdanie" })).toBeVisible();
  });
});
