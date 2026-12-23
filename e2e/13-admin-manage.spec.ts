import { expect, test, type Page } from "@playwright/test";
import { acceptDialogs, LIVE, LIVE_ID, signInAs } from "./helpers";

const ADMIN = `/admin/hackathons/${LIVE_ID}`;

/** Opens the "Upraviť" disclosure of the list row that contains `text`. */
async function openRow(page: Page, text: string) {
  const row = page.locator("details").filter({ hasText: text }).first();
  await row.locator("summary").click();
  return row;
}

test("admin: úprava kategórie a jej poradia sa prejaví na webe", async ({ page }) => {
  await signInAs(page, "Zuzana Kráľová", `${ADMIN}/settings`);
  const row = await openRow(page, "Technológie a AI");
  await row.getByLabel("Cena").fill("500 € a mentoring");
  await row.getByRole("button", { name: "Uložiť", exact: true }).click();
  await expect(row.getByRole("status")).toContainText("Kategória uložená");

  await page.getByRole("button", { name: "Technológie a AI: posunúť nižšie" }).click();
  await expect(page.getByRole("button", { name: "Technológie a AI: posunúť vyššie" })).toBeVisible();

  await page.goto(LIVE);
  await expect(page.getByText("500 € a mentoring")).toBeVisible();
});

test("admin: oznam sa dá upraviť", async ({ page }) => {
  await signInAs(page, "Zuzana Kráľová", `${ADMIN}/announcements`);
  await page.getByLabel("Text oznamu").first().fill("Pôvodný oznam z testu");
  await page.getByRole("button", { name: "Zverejniť" }).click();
  await expect(page.getByRole("status")).toContainText("Oznam zverejnený");

  await page.reload();
  const row = await openRow(page, "Pôvodný oznam z testu");
  await row.getByLabel("Text oznamu").fill("Opravený oznam z testu");
  await row.getByRole("button", { name: "Uložiť", exact: true }).click();
  await expect(page.getByText("Oznam uložený.")).toBeVisible(); // the row is found by its old text, which is gone now
  await page.goto(`${LIVE}/event`);
  await expect(page.getByText("Opravený oznam z testu")).toBeVisible();
});

test("admin: porota na webe a roly účtov", async ({ page }) => {
  acceptDialogs(page);
  await signInAs(page, "Zuzana Kráľová", "/admin/people");

  const judges = page.getByRole("region", { name: /Porotcovia/ });
  await judges.getByText("+ Pridať porotcu").click();
  await judges.getByLabel("Meno").fill("Testovacia Porotkyňa");
  await judges.getByLabel("Čo robí").fill("Partnerka");
  await judges.getByLabel("LinkedIn (voliteľné)").fill("https://evil.example.com/in/x");
  await judges.getByRole("button", { name: "Pridať" }).click();
  await expect(judges.getByText("Zadaj odkaz na profil na linkedin.com/in/…")).toBeVisible();
  await judges.getByLabel("LinkedIn (voliteľné)").fill("linkedin.com/in/test-porotkyna");
  await judges.getByRole("button", { name: "Pridať" }).click();
  await expect(judges.getByRole("status")).toContainText("Pridané");

  await page.goto("/porota");
  await expect(page.getByText("Testovacia Porotkyňa")).toBeVisible();
  await expect(page.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/test-porotkyna",
  );

  await page.goto("/admin/people?q=lucia");
  await page.getByLabel("Rola: Lucia Kováčová").selectOption({ label: "Mentor" });
  await page.getByRole("button", { name: "Uložiť rolu" }).click();
  await expect(page.getByRole("status")).toContainText("Rola zmenená");
  await page.reload();
  await expect(page.getByLabel("Rola: Lucia Kováčová")).toHaveValue("mentor");
  await page.getByLabel("Rola: Lucia Kováčová").selectOption({ label: "Účastník" });
  await page.getByRole("button", { name: "Uložiť rolu" }).click();
  await expect(page.getByRole("status")).toContainText("Rola zmenená");

  // the own role is not editable (no locking yourself out)
  await page.goto("/admin/people?q=zuzana");
  await expect(page.getByLabel("Rola: Zuzana Kráľová")).toHaveCount(0);
});

test("admin: tím premenovať, odobrať člena; nový ročník skopíruje nastavenie", async ({ page }) => {
  acceptDialogs(page);
  await signInAs(page, "Zuzana Kráľová", `${ADMIN}/teams`);

  let row = await openRow(page, "Zelená Bratislava");
  await row.getByLabel("Názov tímu").fill("Zelená Bratislava Plus");
  await row.getByRole("button", { name: "Premenovať" }).click();
  await expect(row.getByRole("status")).toContainText("Tím premenovaný");

  await page.reload();
  row = await openRow(page, "Zelená Bratislava Plus");
  const remove = row.getByRole("button", { name: "Odobrať Ondrej Polák z tímu Zelená Bratislava Plus" });
  await remove.click();
  await expect(remove).toHaveCount(0); // the message goes away with the member's line
  await page.goto(`${LIVE}/event/teams`);
  await expect(page.getByText("Zelená Bratislava Plus")).toBeVisible();

  await page.goto(ADMIN);
  await page.getByLabel("Názov nového ročníka").fill("FI Bratislava Hackathon Test Ročník");
  await page.getByRole("button", { name: "Vytvoriť nový ročník" }).click();
  await expect(page).toHaveURL(/\/admin\/hackathons\/[0-9a-f-]+\/settings$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("FI Bratislava Hackathon Test Ročník");
  await expect(page.getByText("Pripravuje sa").first()).toBeVisible();
  await expect(page.getByText("Technológie a AI")).toBeVisible();
  await expect(page.getByLabel("Štart")).not.toHaveValue("");
});
