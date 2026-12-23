import { expect, test } from "@playwright/test";
import { DEMO_IDS } from "../src/lib/demo/seed";

/**
 * Every internal link, clicked in the production build after a full page load. Guards against client-side
 * navigation that fetches the next page but never shows it (does not happen in `next dev`, so e2e/ misses it).
 * Each page must also survive hydration: no uncaught error in the browser, no error screen, nothing blocked by the CSP.
 */
const LIVE = "/hackathons/fi-bratislava-hackathon";
const ADMIN = `/admin/hackathons/${DEMO_IDS.live}`;
const ROUTES: { who: string; id: string | null; pages: string[] }[] = [
  {
    who: "návštevník",
    id: null,
    pages: [
      "/",
      "/hackathons/skusobny-event",
      LIVE,
      `${LIVE}/event`,
      `${LIVE}/event/teams`,
      `${LIVE}/event/leaderboard`,
      `${LIVE}/event/projects`,
      `${LIVE}/event/program`,
      "/ako-to-funguje",
      "/sutazne-podmienky",
    ],
  },
  {
    who: "Jana",
    id: DEMO_IDS.jana,
    pages: ["/dashboard", `${LIVE}/lobby`, `${LIVE}/team`, `${LIVE}/submit`, "/hackathons/skusobny-rocnik/results"],
  },
  { who: "Peter", id: DEMO_IDS.judge, pages: ["/judge", "/judge/skusobny-rocnik"] },
  {
    who: "Dominik",
    id: DEMO_IDS.host,
    pages: ["/admin", `/admin/hackathons/${DEMO_IDS.hosted}`, `/admin/hackathons/${DEMO_IDS.hosted}/settings`],
  },
  {
    who: "Zuzana",
    id: DEMO_IDS.organizer,
    pages: [
      "/admin",
      "/admin/people",
      ADMIN,
      ...["settings", "program", "teams", "participants", "announcements", "judging"].map((t) => `${ADMIN}/${t}`),
    ],
  },
];

for (const { who, id, pages } of ROUTES) {
  test(`odkazy fungujú: ${who}`, async ({ page, context, baseURL }) => {
    test.setTimeout(900_000);
    if (id) await context.addCookies([{ name: "fi_demo_user", value: id, url: baseURL! }]);
    const dead: string[] = [];
    const broken: string[] = [];
    const seen = new Set<string>();
    page.on("pageerror", (err) => broken.push(`${page.url()}: ${err.message.slice(0, 160)}`));
    page.on("console", (msg) => {
      if (/Content Security Policy/i.test(msg.text())) broken.push(`${page.url()}: ${msg.text().slice(0, 200)}`);
    });
    for (const from of pages) {
      await page.goto(from);
      await page.waitForTimeout(1500); // a render loop or a hydration crash shows up after the first paint
      if (await page.getByText("Niečo sa pokazilo").count()) broken.push(`${from}: chybová obrazovka`);
      const hrefs = await page
        .locator("a[href^='/']:visible:not([target]):not([download])")
        .evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
      for (const href of new Set(hrefs)) {
        const to = new URL(href, baseURL);
        // same page (anchors, filters), downloads and links already tried from another page of the same area
        if (to.pathname === from || /export|api\//.test(href) || seen.has(href)) continue;
        seen.add(href);
        await page.goto(from);
        await page.waitForTimeout(800); // hydration + prefetch, the state in which a person clicks
        await page.locator(`a[href='${href}']:visible`).first().click();
        const moved = await page
          .waitForURL((url) => url.pathname !== from, { timeout: 6000, waitUntil: "commit" })
          .then(
            () => true,
            () => false,
          );
        if (!moved) dead.push(`${from} → ${href}`);
      }
    }
    expect(broken).toEqual([]);
    expect(dead).toEqual([]);
  });
}
