import { describe, expect, it } from "vitest";
import { optionalDiscordUrl } from "./common";

describe("optionalDiscordUrl", () => {
  it("accepts Discord invites and empty values", () => {
    expect(optionalDiscordUrl.parse("https://discord.gg/abc123")).toBe("https://discord.gg/abc123");
    expect(optionalDiscordUrl.parse("https://discord.com/invite/abc123")).toBe("https://discord.com/invite/abc123");
    expect(optionalDiscordUrl.parse("")).toBeNull();
    expect(optionalDiscordUrl.parse(undefined)).toBeNull();
  });

  it("rejects other hosts, look-alikes and plain http", () => {
    for (const bad of [
      "https://discord.gg.evil.com/x",
      "https://evil.com/discord.gg",
      "http://discord.gg/abc",
      "javascript:alert(1)",
      "https://dlscord.gg/abc",
    ])
      expect(optionalDiscordUrl.safeParse(bad).success, bad).toBe(false);
  });
});
