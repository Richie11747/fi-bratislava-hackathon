import { describe, expect, it } from "vitest";
import { githubLogin, normalizeGithub, normalizeLinkedin, normalizeWebsite } from "./profile-links";

describe("normalizeGithub", () => {
  it.each([
    "octo-cat",
    "@octo-cat",
    "github.com/octo-cat",
    "https://github.com/octo-cat/",
    "www.github.com/octo-cat/repo",
  ])("%s → canonical URL", (input) => expect(normalizeGithub(input)).toBe("https://github.com/octo-cat"));

  it("empty is no link", () => {
    expect(normalizeGithub("  ")).toBeNull();
    expect(normalizeGithub(undefined)).toBeNull();
  });

  it.each(["https://github.evil.com/octo", "https://gitlab.com/octo", "javascript:alert(1)", "-bad-", "a".repeat(40)])(
    "refuses %s",
    (input) => expect(normalizeGithub(input)).toBeInstanceOf(Error),
  );
});

describe("githubLogin", () => {
  it("reads the login from a canonical URL", () => {
    expect(githubLogin("https://github.com/Octo-Cat")).toBe("octo-cat");
    expect(githubLogin("https://example.com/octo")).toBeNull();
    expect(githubLogin(null)).toBeNull();
  });
});

describe("normalizeLinkedin", () => {
  it("keeps personal and company pages, drops tracking", () => {
    expect(normalizeLinkedin("linkedin.com/in/jana-novakova?utm=x")).toBe("https://www.linkedin.com/in/jana-novakova");
    expect(normalizeLinkedin("https://sk.linkedin.com/company/fi")).toBe("https://www.linkedin.com/company/fi");
  });

  it.each(["https://linkedin.com.evil.io/in/x", "https://linkedin.com/feed", "jana"])("refuses %s", (input) =>
    expect(normalizeLinkedin(input)).toBeInstanceOf(Error),
  );
});

describe("normalizeWebsite", () => {
  it("adds https and keeps https", () => {
    expect(normalizeWebsite("mojweb.sk")).toBe("https://mojweb.sk/");
    expect(normalizeWebsite("https://janka.dev/portfolio")).toBe("https://janka.dev/portfolio");
  });

  it.each(["http://mojweb.sk", "javascript:alert(1)", "localhost", "https://user:pw@mojweb.sk"])(
    "refuses %s",
    (input) => expect(normalizeWebsite(input)).toBeInstanceOf(Error),
  );
});
