/**
 * Announcements mirrored to the event's Discord channel through an incoming webhook (DISCORD_WEBHOOK_URL).
 * Optional: without the variable nothing is sent. A failure is logged and never affects the announcement.
 */

/** Discord's limit for `content`. */
const MAX_CONTENT = 2000;

export function announcementPayload(input: { hackathonTitle: string; body: string; pinned: boolean; url: string }) {
  const head = `${input.pinned ? "📌 " : ""}**${input.hackathonTitle}**`;
  const tail = `\n\n${input.url}`;
  const room = MAX_CONTENT - head.length - tail.length - 2;
  const body = input.body.length > room ? `${input.body.slice(0, room - 1)}…` : input.body;
  return {
    content: `${head}\n\n${body}${tail}`,
    // an organizer's "@everyone" stays text: nobody gets pinged by the web
    allowed_mentions: { parse: [] as string[] },
  };
}

export function isDiscordWebhookUrl(url: string | undefined): url is string {
  if (!url) return false;
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      ["discord.com", "discordapp.com"].includes(u.hostname) &&
      u.pathname.startsWith("/api/webhooks/")
    );
  } catch {
    return false;
  }
}

export async function postToDiscord(payload: ReturnType<typeof announcementPayload>): Promise<void> {
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!isDiscordWebhookUrl(url)) return;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("[discord] webhook failed", res.status);
  } catch (err) {
    console.error("[discord] webhook failed", err);
  }
}
