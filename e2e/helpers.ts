import { expect, type Page } from "@playwright/test";

/** The live demo hackathon (lib/demo/seed.ts): mid-weekend right after the server seeds a fresh database. */
export const LIVE = "/hackathons/fi-bratislava-hackathon";
export const LIVE_ID = "00000000-0000-4000-b000-000000000001";
/** Skúšobný event, hosted by Dominik Vrba: registration is open. */
export const HOSTED_ID = "00000000-0000-4000-b000-000000000003";

/** Signs in as one of the personas on the demo login screen (button text starts with the name). */
export async function signInAs(page: Page, name: string, next = "/dashboard") {
  await page.context().clearCookies();
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole("button", { name: new RegExp(`^${name}`) }).click();
  await page.waitForURL((url) => url.pathname === next);
}

/** Signs in with any e-mail: an existing demo profile is reused, an unknown one becomes a new participant. */
export async function signInWithEmail(page: Page, email: string, name: string, next = "/dashboard") {
  await page.context().clearCookies();
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Meno").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Pokračovať" }).click();
  await page.waitForURL((url) => url.pathname === next);
}

/** Registers the signed-in user for the live hackathon. */
export async function registerForLive(page: Page) {
  await page.goto(LIVE);
  await page.getByLabel(/Súťažné podmienky a Kódex správania/).check();
  await page.getByLabel(/Beriem na vedomie spracúvanie osobných údajov/).check();
  await page.getByLabel("Potvrdzujem, že mám aspoň 18 rokov.").check();
  await page.getByRole("button", { name: "Zaregistrovať sa" }).click();
  await expect(page.getByText("Registrácia potvrdená")).toBeVisible();
}

/** Accepts every confirm() dialog for the rest of the test (forms with a confirm step). */
export function acceptDialogs(page: Page) {
  page.on("dialog", (dialog) => void dialog.accept());
}
