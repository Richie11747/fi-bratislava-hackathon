import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emails, isEmailConfigured, sendEmail, sendEmailBatch } from ".";

const mail = (i = 0) => ({ to: `p${i}@example.com`, subject: "Test", html: "<p>x</p>" });
const answer = (status: number) => new Response("{}", { status });
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("EMAIL_FROM", "FI Hackathon <a@example.com>");
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sending e-mail", () => {
  it("does nothing without a key or with the placeholder sender", async () => {
    expect(isEmailConfigured({ RESEND_API_KEY: "k", EMAIL_FROM: "S <h@YOUR-DOMAIN>" })).toBe(false);
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await sendEmail(mail())).toBe(false);
    await sendEmailBatch([mail()]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("tries again when Resend says there were too many requests", async () => {
    fetchMock.mockResolvedValueOnce(answer(429)).mockResolvedValueOnce(answer(200));
    expect(await sendEmail(mail(), 0)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports a refused e-mail and a dead network without throwing", async () => {
    fetchMock.mockResolvedValueOnce(answer(403));
    expect(await sendEmail(mail(), 0)).toBe(false);
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect(await sendEmail(mail(), 0)).toBe(false);
  });

  it("sends 250 e-mails in three requests, everybody once", async () => {
    fetchMock.mockImplementation(async () => answer(200));
    await sendEmailBatch(
      Array.from({ length: 250 }, (_, i) => mail(i)),
      0,
    );
    const sent = fetchMock.mock.calls.flatMap(([, init]) => JSON.parse(String(init!.body)) as { to: string }[]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(new Set(sent.map((m) => m.to)).size).toBe(250);
  });
});

it("the sign-in e-mail carries the code and an escaped link", () => {
  const { html, subject } = emails.signIn({ code: "123456", url: "https://x.sk/auth/confirm?token_hash=a&next=%2F" });
  expect(subject).toContain("123456");
  expect(html).toContain("123456");
  expect(html).toContain("token_hash=a&amp;next=%2F");
});
