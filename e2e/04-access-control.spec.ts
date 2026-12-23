import { expect, test } from "@playwright/test";
import { LIVE_ID, signInAs } from "./helpers";

test("neprihlásený používateľ ide na prihlásenie a vráti sa späť", async ({ page }) => {
  await page.goto(`/admin/hackathons/${LIVE_ID}/judging`);
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fhackathons%2F/);
  await page.getByRole("button", { name: /^Zuzana Kráľová/ }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/hackathons/${LIVE_ID}/judging$`));
});

test("účastník sa nedostane do administrácie ani k porote", async ({ page }) => {
  await signInAs(page, "Tomáš Baláž");
  for (const path of ["/admin", `/admin/hackathons/${LIVE_ID}`, "/judge"]) {
    await page.goto(path);
    await expect(page, `${path} musí presmerovať`).toHaveURL(/\/dashboard\?error=forbidden/);
  }
});

test("admin stránku nedostane účastník ani bez layoutu", async ({ page }) => {
  // The client router may ask for a page alone, claiming it already has the admin layout. Each page must check the role.
  await signInAs(page, "Tomáš Baláž");
  const leaf = ["__PAGE__", {}, null, "refetch"];
  const tree = (segments: unknown[]) => [
    "",
    { children: segments.reduceRight((child, s) => [s, { children: child }], leaf as unknown) },
    null,
    null,
    16,
  ];
  const id = ["id", LIVE_ID, "d", null];
  for (const [path, segments] of [
    ["/admin", []],
    [`/admin/hackathons/${LIVE_ID}`, ["hackathons", id]],
    [`/admin/hackathons/${LIVE_ID}/participants`, ["hackathons", id, "participants"]],
    [`/admin/hackathons/${LIVE_ID}/judging`, ["hackathons", id, "judging"]],
    ...["settings", "program", "teams", "announcements"].map(
      (tab) => [`/admin/hackathons/${LIVE_ID}/${tab}`, ["hackathons", id, tab]] as [string, unknown[]],
    ),
    ["/admin/people", ["people"]],
  ] as [string, unknown[]][]) {
    const res = await page.request.get(path, {
      headers: {
        RSC: "1",
        "Next-Router-State-Tree": encodeURIComponent(JSON.stringify(tree(["(admin)", "admin", ...segments]))),
      },
    });
    const body = await res.text();
    expect(body, path).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]+/);
    expect(body, path).not.toMatch(/Nový hackathon|Zamietnuť|Zverejniť výsledky|Uložiť rolu|Zrušiť tím|Nový ročník/);
  }
});

test("porotca sa nedostane do administrácie", async ({ page }) => {
  await signInAs(page, "Peter Hudák");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/dashboard\?error=forbidden/);
});

test("export kontaktov nedostane účastník ani porotca", async ({ page }) => {
  for (const who of ["Tomáš Baláž", "Peter Hudák"]) {
    await signInAs(page, who);
    const response = await page.request.get(`/admin/hackathons/${LIVE_ID}/participants/export`, { maxRedirects: 0 });
    expect(response.status(), who).not.toBe(200);
    expect(response.headers()["content-type"] ?? "", who).not.toContain("text/csv");
  }
});

test("health endpoint: 200 s databázou, bez citlivých údajov", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  const body = await res.json();
  expect(body).toMatchObject({ ok: true, mode: "demo", db: "ok" });
  expect(Object.keys(body).sort()).toEqual(["db", "latencyMs", "mode", "ok"]);
});

test("bezpečnostné hlavičky na každej stránke", async ({ request }) => {
  for (const path of ["/", "/event", "/login"]) {
    const h = (await request.get(path)).headers();
    expect(h["x-frame-options"], path).toBe("DENY");
    expect(h["content-security-policy"], path).toContain("frame-ancestors 'none'");
    expect(h["x-content-type-options"], path).toBe("nosniff");
    expect(h["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
  }
});
