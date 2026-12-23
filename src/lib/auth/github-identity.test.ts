import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: () => ({}), schema: {} }));

const { githubUrlFromIdentities } = await import("./github-identity");

describe("githubUrlFromIdentities", () => {
  it("takes the login of the linked GitHub identity", () => {
    expect(
      githubUrlFromIdentities([
        { provider: "email", identity_data: { email: "x@example.com" } },
        { provider: "github", identity_data: { user_name: "Octo-Cat" } },
      ]),
    ).toBe("https://github.com/Octo-Cat");
  });

  it("falls back to preferred_username", () => {
    expect(githubUrlFromIdentities([{ provider: "github", identity_data: { preferred_username: "octo" } }])).toBe(
      "https://github.com/octo",
    );
  });

  it("no GitHub identity, or junk in its data, gives nothing", () => {
    expect(githubUrlFromIdentities([{ provider: "google", identity_data: { user_name: "octo" } }])).toBeNull();
    expect(githubUrlFromIdentities([{ provider: "github", identity_data: { user_name: "../evil" } }])).toBeNull();
    expect(githubUrlFromIdentities(undefined)).toBeNull();
  });
});
