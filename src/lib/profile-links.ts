/**
 * Profile links (GitHub, LinkedIn, personal site): what people type is turned into one canonical https URL,
 * and the GitHub and LinkedIn fields only accept their own sites, so a profile can't carry a look-alike link.
 * Each function returns the URL, null for an empty field, or an Error with the message for the form.
 */

// GitHub logins: letters, digits and single hyphens, max 39 characters, no leading or trailing hyphen.
const GITHUB_LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

function parseLoose(value: string): URL | null {
  const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  return URL.canParse(withScheme) ? new URL(withScheme) : null;
}

/** `meno`, `@meno`, `github.com/meno` or `https://github.com/meno/` → `https://github.com/meno`. */
export function normalizeGithub(raw: string | null | undefined): string | null | Error {
  const v = raw?.trim();
  if (!v) return null;
  let login = v.replace(/^@/, "");
  if (login.includes("/") || login.includes(".") || login.includes(":")) {
    const u = parseLoose(v);
    if (!u || !["github.com", "www.github.com"].includes(u.hostname.toLowerCase())) {
      return new Error("Zadaj GitHub používateľa alebo odkaz na github.com/…");
    }
    login = u.pathname.split("/").filter(Boolean)[0] ?? "";
  }
  if (!GITHUB_LOGIN.test(login)) return new Error("Toto nie je platné GitHub meno.");
  return `https://github.com/${login}`;
}

/** The GitHub login in a canonical GitHub URL (lowercase, for comparing), or null. */
export function githubLogin(url: string | null | undefined): string | null {
  const m = url?.match(/^https:\/\/github\.com\/([^/]+)$/i);
  return m ? m[1]!.toLowerCase() : null;
}

/** Only personal (`/in/…`) and company (`/company/…`) pages on linkedin.com; query and hash dropped. */
export function normalizeLinkedin(raw: string | null | undefined): string | null | Error {
  const v = raw?.trim();
  if (!v) return null;
  const u = parseLoose(v);
  const host = u?.hostname.toLowerCase() ?? "";
  if (!u || !(host === "linkedin.com" || host.endsWith(".linkedin.com"))) {
    return new Error("Zadaj odkaz na profil na linkedin.com/in/…");
  }
  const [kind, slug] = u.pathname.split("/").filter(Boolean);
  if (!slug || !["in", "company"].includes(kind ?? "")) {
    return new Error("Zadaj odkaz na profil na linkedin.com/in/…");
  }
  return `https://www.linkedin.com/${kind}/${encodeURIComponent(decodeURIComponent(slug))}`;
}

/** Any https site; `mojweb.sk` gets https:// added. Plain http and other schemes are refused. */
export function normalizeWebsite(raw: string | null | undefined): string | null | Error {
  const v = raw?.trim();
  if (!v) return null;
  if (/^[a-z][a-z\d+.-]*:/i.test(v) && !/^https:\/\//i.test(v)) return new Error("Web musí začínať https://");
  const u = parseLoose(v);
  if (!u || !u.hostname.includes(".") || u.username || u.password) return new Error("Zadaj platnú adresu webu.");
  return u.toString();
}
