import { describe, expect, it } from "vitest";
import { auditLogCutoff, registrationsExpireAt, retentionStage } from "./retention";

const ended = { status: "finished", endsAt: new Date("2026-03-15T18:00:00Z") };

describe("retentionStage", () => {
  it("keeps everything of a hackathon that is not finished, whatever the dates", () => {
    for (const status of ["draft", "registration", "live", "judging"])
      expect(retentionStage({ ...ended, status }, new Date("2040-01-01"))).toBe("keep");
    expect(retentionStage({ status: "finished", endsAt: null }, new Date("2040-01-01"))).toBe("keep");
  });

  it("keeps the first 3 months after the end", () => {
    expect(retentionStage(ended, new Date("2026-06-15T17:59:59Z"))).toBe("keep");
  });

  it("deletes registrations from 3 months after the end", () => {
    expect(retentionStage(ended, new Date("2026-06-15T18:00:00Z"))).toBe("registrations");
    expect(retentionStage(ended, new Date("2031-03-15T17:00:00Z"))).toBe("registrations");
  });

  it("deletes the winners' records too after 5 years", () => {
    expect(retentionStage(ended, new Date("2031-03-15T18:00:00Z"))).toBe("all");
  });
});

describe("registrationsExpireAt", () => {
  it("is 3 months after the end of a finished hackathon", () => {
    expect(registrationsExpireAt(ended)?.toISOString()).toBe("2026-06-15T18:00:00.000Z");
    expect(registrationsExpireAt({ ...ended, status: "judging" })).toBeNull();
  });
});

describe("auditLogCutoff", () => {
  it("is one year back", () => {
    expect(auditLogCutoff(new Date("2026-12-16T10:00:00Z")).toISOString()).toBe("2025-12-16T10:00:00.000Z");
  });
});
