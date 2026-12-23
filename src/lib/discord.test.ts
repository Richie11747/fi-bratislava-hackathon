import { describe, expect, it } from "vitest";
import { announcementPayload, isDiscordWebhookUrl } from "./discord";

const base = {
  hackathonTitle: "FI Bratislava Hackathon",
  body: "Stream začína o 18:00.",
  pinned: false,
  url: "https://x.sk/hackathons/a/lobby",
};

describe("announcementPayload", () => {
  it("puts the hackathon, the text and the link into one message", () => {
    expect(announcementPayload(base).content).toBe(
      "**FI Bratislava Hackathon**\n\nStream začína o 18:00.\n\nhttps://x.sk/hackathons/a/lobby",
    );
  });

  it("marks pinned announcements", () => {
    expect(announcementPayload({ ...base, pinned: true }).content.startsWith("📌 **")).toBe(true);
  });

  it("never pings anybody", () => {
    expect(announcementPayload({ ...base, body: "@everyone pozor" }).allowed_mentions).toEqual({ parse: [] });
  });

  it("stays within Discord's 2000 characters and keeps the link", () => {
    const { content } = announcementPayload({
      ...base,
      body: "a".repeat(2000),
    });
    expect(content.length).toBeLessThanOrEqual(2000);
    expect(content.endsWith(base.url)).toBe(true);
    expect(content).toContain("…");
  });
});

describe("isDiscordWebhookUrl", () => {
  it("accepts only Discord webhook URLs over https", () => {
    expect(isDiscordWebhookUrl("https://discord.com/api/webhooks/1/abc")).toBe(true);
    expect(isDiscordWebhookUrl("http://discord.com/api/webhooks/1/abc")).toBe(false);
    expect(isDiscordWebhookUrl("https://evil.example/api/webhooks/1/abc")).toBe(false);
    expect(isDiscordWebhookUrl("https://discord.com/invite/abc")).toBe(false);
    expect(isDiscordWebhookUrl(undefined)).toBe(false);
  });
});
