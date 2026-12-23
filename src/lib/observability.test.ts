import { describe, expect, it } from "vitest";
import { isErrorReportingOn, scrubEvent } from "./observability";

describe("isErrorReportingOn", () => {
  it("needs a DSN and a real database", () => {
    expect(isErrorReportingOn({ SENTRY_DSN: "https://k@o.ingest.sentry.io/1", DATABASE_URL: "postgres://x" })).toBe(
      true,
    );
    expect(isErrorReportingOn({ DATABASE_URL: "postgres://x" })).toBe(false);
    expect(isErrorReportingOn({ SENTRY_DSN: "https://k@o.ingest.sentry.io/1" })).toBe(false); // demo mode
  });
});

describe("scrubEvent", () => {
  it("keeps the route, drops who and what they sent", () => {
    const event = scrubEvent({
      message: "boom",
      user: { id: "u1", email: "jana@example.com", ip_address: "1.2.3.4" },
      breadcrumbs: [{ message: "clicked" }],
      request: {
        url: "https://web.sk/join/ABC123?email=jana@example.com",
        cookies: { fi_demo_user: "x" },
        headers: { cookie: "sb=…", "x-forwarded-for": "1.2.3.4" },
        data: "fullName=Jana",
        query_string: "email=jana@example.com",
      },
    });
    expect(event).toEqual({ message: "boom", request: { url: "https://web.sk/join/ABC123" } });
  });
});
