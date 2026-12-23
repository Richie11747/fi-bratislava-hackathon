import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { HOSTED_ID, LIVE, LIVE_ID, signInAs } from "./helpers";

/**
 * Accessibility (axe, WCAG 2.1 A + AA) and phone width (375 px) on the main screens of every role.
 * Runs last: by now the live hackathon has teams, a submission and published results, so pages are full.
 */
type Who = "anonymous" | "Jana Nováková" | "Peter Hudák" | "Dominik Vrba" | "Zuzana Kráľová";

const PAGES: [Who, string][] = [
  ["anonymous", "/"],
  ["anonymous", LIVE],
  ["anonymous", "/hackathons/skusobny-event"],
  ["anonymous", `${LIVE}/results`],
  ["anonymous", `${LIVE}/projects`],
  ["anonymous", "/login"],
  ["anonymous", "/ako-to-funguje"],
  ["anonymous", "/porota"],
  ["anonymous", "/faq"],
  ["anonymous", "/kontakt"],
  ["anonymous", "/sutazne-podmienky"],
  ["anonymous", "/ochrana-udajov"],
  ["anonymous", "/podmienky-pouzivania"],
  ["anonymous", "/kodex-spravania"],
  ["anonymous", "/cookies"],
  ["anonymous", `${LIVE}/event`],
  ["anonymous", `${LIVE}/event/teams`],
  ["anonymous", `${LIVE}/event/leaderboard`],
  ["anonymous", `${LIVE}/event/projects`],
  ["anonymous", `${LIVE}/event/program`],
  ["anonymous", `${LIVE}/event/present`],
  ["Jana Nováková", "/dashboard"],
  ["Jana Nováková", "/profile"],
  ["Jana Nováková", `${LIVE}/lobby`],
  ["Jana Nováková", `${LIVE}/teams`],
  ["Jana Nováková", `${LIVE}/team`],
  ["Jana Nováková", `${LIVE}/submit`],
  ["Peter Hudák", "/judge"],
  ["Peter Hudák", "/judge/fi-bratislava-hackathon"],
  ["Dominik Vrba", "/admin"],
  ["Dominik Vrba", `/admin/hackathons/${HOSTED_ID}`],
  ["Dominik Vrba", `/admin/hackathons/${HOSTED_ID}/settings`],
  ["Zuzana Kráľová", "/admin"],
  ["Zuzana Kráľová", `/admin/hackathons/${LIVE_ID}`],
  ["Zuzana Kráľová", `/admin/hackathons/${LIVE_ID}/participants`],
  ["Zuzana Kráľová", `/admin/hackathons/${LIVE_ID}/judging`],
  ["Zuzana Kráľová", `/admin/hackathons/${LIVE_ID}/settings`],
  ["Zuzana Kráľová", `/admin/hackathons/${LIVE_ID}/program`],
  ["Zuzana Kráľová", `/admin/hackathons/${LIVE_ID}/teams`],
  ["Zuzana Kráľová", `/admin/hackathons/${LIVE_ID}/announcements`],
  ["Zuzana Kráľová", "/admin/people"],
];

async function openAs(page: Page, who: Who, path: string) {
  // fade-in animations start at opacity 0: axe must see the settled page, not a half-faded one
  await page.emulateMedia({ reducedMotion: "reduce" });
  if (who === "anonymous") {
    await page.context().clearCookies();
    await page.goto(path);
  } else {
    await signInAs(page, who, path);
  }
  await page.waitForLoadState("networkidle");
}

async function axeViolations(page: Page) {
  // data-decorative-layer: the aria-hidden copy of the landing headline, shown only over the dark panel through
  // clip-path; axe measures it against the white page behind it (false contrast failure).
  const { violations } = await new AxeBuilder({ page })
    .exclude("[data-decorative-layer]")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes
        .map((n) => n.target.join(" "))
        .slice(0, 4)
        .join("\n    ")}`,
  );
}

for (const [who, path] of PAGES) {
  test(`prístupnosť a mobil: ${path} (${who})`, async ({ page }) => {
    await openAs(page, who, path);
    expect(await axeViolations(page), "axe na desktope").toEqual([]);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      // What matters: the page itself must not scroll sideways on a phone.
      if (document.documentElement.scrollWidth <= width + 1) return [];
      // It does: list the HTML elements that stick out (SVG children are clipped inside their <svg>).
      return [...document.querySelectorAll("body *")]
        .filter((el) => {
          if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) return false;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.right <= width + 1) return false;
          // content inside an intentional horizontal scroller (tables, tab bars) is fine
          for (let p = el.parentElement; p; p = p.parentElement) {
            const ox = getComputedStyle(p).overflowX;
            if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") return false;
          }
          return true;
        })
        .slice(0, 5)
        .map(
          (el) =>
            `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 3).join(".")} → ${Math.round(el.getBoundingClientRect().right)}px`,
        );
    });
    expect(overflow, "nič nesmie trčať za 375 px").toEqual([]);
    expect(await axeViolations(page), "axe na mobile").toEqual([]);
  });
}
