import { describe, expect, it } from "vitest";
import {
  canEditSubmission,
  canManageTeams,
  generateInviteCode,
  isRegistrationOpen,
  meetsMinTeamSize,
  nextMilestone,
  submissionBlocker,
  slugify,
  teamHasRoom,
} from "./rules";

const d = (iso: string) => new Date(iso);
const base = {
  status: "registration" as const,
  registrationOpensAt: d("2027-02-01T00:00:00Z"),
  registrationClosesAt: d("2027-03-15T22:59:00Z"),
  startsAt: d("2027-03-16T17:00:00Z"),
  submissionDeadline: d("2027-03-18T11:00:00Z"),
  endsAt: d("2027-03-18T17:00:00Z"),
};

describe("isRegistrationOpen", () => {
  it("is open inside the window", () => {
    expect(isRegistrationOpen(base, d("2027-03-01T10:00:00Z"))).toBe(true);
  });
  it("is closed before, after, and in the wrong status", () => {
    expect(isRegistrationOpen(base, d("2027-01-01T00:00:00Z"))).toBe(false);
    expect(isRegistrationOpen(base, d("2027-03-16T00:00:00Z"))).toBe(false);
    expect(isRegistrationOpen({ ...base, status: "draft" }, d("2027-03-01T10:00:00Z"))).toBe(false);
    expect(isRegistrationOpen({ ...base, status: "judging" }, d("2027-03-01T10:00:00Z"))).toBe(false);
  });
});

describe("teams and submissions", () => {
  it("allows team changes until the submission deadline", () => {
    const live = { ...base, status: "live" as const };
    expect(canManageTeams(live, d("2027-03-17T10:00:00Z"))).toBe(true);
    expect(canManageTeams(live, d("2027-03-18T12:00:00Z"))).toBe(false);
  });
  it("allows submissions only while live, before the deadline and unlocked", () => {
    const live = { ...base, status: "live" as const };
    const during = d("2027-03-17T10:00:00Z");
    expect(canEditSubmission(live, false, during)).toBe(true);
    expect(canEditSubmission(live, true, during)).toBe(false);
    expect(canEditSubmission(base, false, during)).toBe(false);
    expect(canEditSubmission(live, false, d("2027-03-18T11:00:01Z"))).toBe(false);
  });
  it("checks team size limits", () => {
    expect(teamHasRoom(4, 5)).toBe(true);
    expect(teamHasRoom(5, 5)).toBe(false);
    expect(meetsMinTeamSize(1, 2)).toBe(false);
    expect(meetsMinTeamSize(2, 2)).toBe(true);
  });
});

describe("nextMilestone", () => {
  it("returns the nearest future date", () => {
    expect(nextMilestone(base, d("2027-03-10T00:00:00Z"))?.label).toBe("Štart hackathonu");
    expect(nextMilestone(base, d("2027-03-17T00:00:00Z"))?.label).toBe("Deadline odovzdania");
    expect(nextMilestone(base, d("2027-04-01T00:00:00Z"))).toBeNull();
    expect(nextMilestone({ ...base, status: "judging" }, d("2027-03-10T00:00:00Z"))).toBeNull();
  });
});

describe("helpers", () => {
  it("generates unambiguous invite codes", () => {
    expect(generateInviteCode()).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  });
  it("slugifies Slovak titles", () => {
    expect(slugify("Jarný Hackathon 2027: Umelá inteligencia!")).toBe("jarny-hackathon-2027-umela-inteligencia");
    expect(slugify("  --  ")).toBe("");
  });
});

describe("submissionBlocker", () => {
  const ok = {
    memberCount: 2,
    minTeamSize: 1,
    hackathonHasCategories: true,
    teamHasCategory: true,
  };
  it("allows a complete team", () => expect(submissionBlocker(ok)).toBeNull());
  it("requires the minimum team size first", () =>
    expect(submissionBlocker({ ...ok, memberCount: 1, minTeamSize: 2, teamHasCategory: false })).toMatch(/aspoň 2/));
  it("requires a category when the hackathon has categories", () => {
    expect(submissionBlocker({ ...ok, teamHasCategory: false })).toMatch(/kategóriu/);
    expect(submissionBlocker({ ...ok, teamHasCategory: false, hackathonHasCategories: false })).toBeNull();
  });
});
