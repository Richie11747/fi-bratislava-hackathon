import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { mayAccess, ruleFor, type Caller } from "../src/lib/security/access-policy";
import { fillParams, listAppRoutes, type AppRoute } from "../src/lib/security/app-routes";
import { HOSTED_ID, LIVE_ID, signInAs } from "./helpers";

/**
 * Every page and API route of the app (found on disk) × every kind of caller, checked against
 * src/lib/security/access-policy.ts. Nothing here names a feature: a new page is tested as soon as it has a rule.
 * Only the demo personas and sample ids below are specific to the demo data.
 */

const PERSONAS: Record<Exclude<Caller, "anonymous">, string> = {
  participant: "Tomáš Baláž",
  judge: "Peter Hudák",
  host: "Dominik Vrba",
  organizer: "Zuzana Kráľová",
};

/** Values for [param] segments. A wrong one only turns a page into a 404, which never counts as a leak. */
const SAMPLES: Record<string, string> = {
  slug: "fi-bratislava-hackathon",
  id: LIVE_ID,
  code: "ZELENA23",
  submissionId: "00000000-0000-4000-8f00-000000000001",
};
/** Per-route samples where the param means something else. */
const SAMPLES_BY_ROUTE: Record<string, Record<string, string>> = {
  "/hackathons/[slug]/event/teams/[id]": { id: "00000000-0000-4000-8e00-000000000001" },
};

const ROUTES = listAppRoutes().filter((r) => ruleFor(r.url));
/** A host is let in only to the hackathon they host, so that is the one their allowed pages are tried with. */
const url = (r: AppRoute, caller?: Caller) =>
  fillParams(r.url, {
    ...SAMPLES,
    ...(caller === "host" && ruleFor(r.url)?.access === "host" ? { id: HOSTED_ID } : {}),
    ...SAMPLES_BY_ROUTE[r.url],
  });

const AWAY = /\/login|error=forbidden|^\/$|^https?:\/\/[^/]+\/?$/;

/**
 * Sent away by an auth check: to sign-in, to "forbidden" or home, or refused outright. A page that already started
 * streaming can't change its status any more: Next then puts the redirect into the body (meta refresh + NEXT_REDIRECT).
 */
function refused(status: number, location: string, body = "") {
  if ([401, 403, 404, 405].includes(status)) return true;
  if (status >= 300 && status < 400) return AWAY.test(location) || location === "";
  const embedded = /NEXT_REDIRECT;(?:replace|push);([^;]+);/.exec(body)?.[1];
  return embedded !== undefined && AWAY.test(embedded);
}

/**
 * The router tree Next's client sends when it already shows the layouts and asks for the page alone.
 * A page that leaves the check to its layout renders here without it.
 */
function routerTree(r: AppRoute, filled: string) {
  const values = filled.split("/").filter(Boolean);
  let i = 0;
  const segs = r.segments.map((s) => {
    if (/^\(.*\)$/.test(s)) return s;
    const v = values[i++];
    const m = /^\[(.+)\]$/.exec(s);
    return m ? [m[1], v, "d", null] : s;
  });
  const leaf: unknown = ["__PAGE__", {}, null, "refetch"];
  const children = segs.reduceRight((child, s) => [s, { children: child }], leaf);
  return encodeURIComponent(JSON.stringify(["", { children }, null, null, 16]));
}

async function check(request: APIRequestContext, caller: Caller) {
  const problems: string[] = [];
  for (const r of ROUTES) {
    const rule = ruleFor(r.url)!;
    const path = url(r, caller);
    const allowed = mayAccess(rule.access, caller);
    const res = await request.get(path, { maxRedirects: 0 });
    const status = res.status();
    const location = res.headers()["location"] ?? "";
    const body = status === 200 ? await res.text() : "";
    const denied = refused(status, location, body);

    if (status >= 500) problems.push(`${path}: ${status} (chyba servera)`);
    else if (!allowed && !denied)
      problems.push(`${path}: ${caller} dostal ${status}, má byť odmietnutý (${rule.access})`);
    else if (allowed && rule.access !== "public" && denied && status !== 404 && status !== 405)
      problems.push(`${path}: ${caller} odmietnutý (${status} → ${location}), hoci má prístup`);

    // the same page without its layouts
    if (!allowed && r.kind === "page") {
      const headers = { RSC: "1", "Next-Router-State-Tree": routerTree(r, path) };
      let rsc = await request.get(path, { maxRedirects: 0, headers });
      // Next first sends the request to the same address with a cache-busting ?_rsc=: follow that one hop
      const hop = rsc.headers()["location"] ?? "";
      if (rsc.status() === 307 && hop.includes("_rsc=")) rsc = await request.get(hop, { maxRedirects: 0, headers });
      const rscBody = await rsc.text();
      const ok = refused(rsc.status(), rsc.headers()["location"] ?? "", rscBody) || /NEXT_HTTP_ERROR/.test(rscBody);
      if (!ok) problems.push(`${path}: bez layoutu ${caller} dostal ${rsc.status()} s obsahom stránky`);
    }

    // anonymous visitors never see anyone's e-mail
    if (caller === "anonymous" && allowed && status === 200 && r.kind === "page") {
      // sample values in empty fields, in the HTML and in the RSC payload
      const visible = body.replace(/placeholder(?:=|\\?":\\?)"[^"\\]*/g, "");
      const emails = (visible.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? []).filter(
        (e) => !/@example\.(com|org)$|\.(png|svg|jpe?g|webp|js|css)$/.test(e),
      );
      if (emails.length) problems.push(`${path}: verejne ukazuje e-maily ${[...new Set(emails)].join(", ")}`);
    }
  }
  return problems;
}

async function signIn(page: Page, caller: Caller) {
  if (caller === "anonymous") return page.context().clearCookies();
  await signInAs(page, PERSONAS[caller]);
}

for (const caller of ["anonymous", "participant", "judge", "host", "organizer"] as Caller[]) {
  test(`prístup podľa access-policy: ${caller}`, async ({ page }) => {
    test.setTimeout(900_000);
    await signIn(page, caller);
    expect(await check(page.request, caller)).toEqual([]);
  });
}

test("hostiteľ sa k cudziemu hackathonu nedostane na žiadnej adrese administrácie", async ({ page }) => {
  await signIn(page, "host");
  for (const r of ROUTES.filter((x) => ruleFor(x.url)!.access === "host" && x.url.includes("[id]"))) {
    const path = fillParams(r.url, { id: LIVE_ID });
    const res = await page.request.get(path, { maxRedirects: 0 });
    const body = res.status() === 200 ? await res.text() : "";
    expect(refused(res.status(), res.headers()["location"] ?? "", body), path).toBe(true);
    expect(body, path).not.toMatch(/@demo\.example/);
  }
});

test("tajné adresy (cron) bez správneho tajomstva neodpovedajú", async ({ request }) => {
  for (const r of ROUTES.filter((x) => ruleFor(x.url)!.access === "secret")) {
    for (const auth of [undefined, "Bearer ", "Bearer wrong", "Bearer undefined"]) {
      const res = await request.get(url(r), { headers: auth ? { authorization: auth } : {}, maxRedirects: 0 });
      expect([401, 403, 404], `${r.url} ${auth ?? "bez hlavičky"}`).toContain(res.status());
    }
  }
});

test("bezpečnostné hlavičky na všetkých verejných stránkach", async ({ request }) => {
  for (const r of ROUTES.filter((x) => x.kind === "page" && ruleFor(x.url)!.access === "public")) {
    const h = (await request.get(url(r))).headers();
    expect(h["x-frame-options"], r.url).toBe("DENY");
    expect(h["x-content-type-options"], r.url).toBe("nosniff");
    expect(h["content-security-policy"] ?? "", r.url).toMatch(/frame-ancestors 'none'/);
    expect(h["content-security-policy"] ?? "", r.url).toMatch(/script-src[^;]*'nonce-/);
  }
});

test("prihlásenie nikdy nepresmeruje na cudziu adresu", async ({ page, baseURL }) => {
  const home = new URL(baseURL!).host;
  for (const next of [
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "https://evil.example",
    "javascript:alert(1)",
  ]) {
    await page.context().clearCookies();
    await page.goto(`/login?next=${encodeURIComponent(next)}`);
    await page.getByRole("button", { name: /^Tomáš Baláž/ }).click();
    await page.waitForURL((u) => u.pathname !== "/login");
    expect(new URL(page.url()).host, next).toBe(home);
  }
});
