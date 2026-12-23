import { expect, test } from "@playwright/test";
import { acceptDialogs, signInAs, signInWithEmail } from "./helpers";

/**
 * GDPR: download my data and delete my account. Runs last (it deletes people) and after 03, which
 * finishes the live hackathon: while a hackathon runs, deleting an account is refused.
 * Filip leads Splátka and Kasička with Simona: after he deletes his account both teams stay, led by Simona.
 */
test("moje dáta: JSON export obsahuje iba moje údaje", async ({ page }) => {
  await signInWithEmail(page, "filip@demo.example", "Filip Šimko", "/profile");
  const res = await page.request.get("/profile/export");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-disposition"]).toContain("attachment");
  const data = await res.json();
  expect(data.profile.email).toBe("filip@demo.example");
  expect(data.teams.map((t: { team: string }) => t.team)).toEqual(expect.arrayContaining(["Splátka", "Kasička"]));
  expect(JSON.stringify(data)).not.toContain("simona@demo.example"); // teammates' e-mails never leave
});

test("export bez prihlásenia nejde", async ({ page }) => {
  await page.context().clearCookies();
  const res = await page.request.get("/profile/export", { maxRedirects: 0 });
  expect(res.status()).toBeGreaterThanOrEqual(300);
  expect(res.status()).toBeLessThan(400);
});

test("porotca si účet sám nezmaže", async ({ page }) => {
  acceptDialogs(page);
  await signInAs(page, "Peter Hudák", "/profile");
  await page.getByLabel("Pre potvrdenie napíš ZMAZAŤ").fill("ZMAZAŤ");
  await page.getByRole("button", { name: "Natrvalo zmazať účet" }).click();
  await expect(page.getByText(/Účet poroty alebo organizátora/)).toBeVisible();
});

test("zmazanie účtu: potvrdenie slovom, vedenie tímu prejde na ďalšieho člena", async ({ page }) => {
  acceptDialogs(page);
  await signInWithEmail(page, "filip@demo.example", "Filip Šimko", "/profile");
  const confirm = page.getByLabel("Pre potvrdenie napíš ZMAZAŤ");
  const remove = page.getByRole("button", { name: "Natrvalo zmazať účet" });

  await confirm.fill("áno");
  await remove.click();
  await expect(page.getByText("Pre potvrdenie napíš ZMAZAŤ.")).toBeVisible();

  await confirm.fill("zmazať");
  await remove.click();
  await expect(page).toHaveURL(/\/ucet-zmazany$/);
  await expect(page.getByRole("heading", { name: "Účet je zmazaný." })).toBeVisible();

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);

  // Simona still has both teams, now as their leader
  await signInWithEmail(page, "simona@demo.example", "Simona Vargová");
  await expect(page.getByText("Kasička")).toBeVisible();
  await expect(page.getByText("Splátka")).toBeVisible();
  const res = await page.request.get("/profile/export");
  const roles = (await res.json()).teams.map((t: { role: string }) => t.role);
  expect(roles).toEqual(["leader", "leader"]);
});
