import { describe, expect, it } from "vitest";
import { eventPhases, projectsArePublic, scoresArePublic } from "./phases";

const now = new Date("2027-01-02T12:00:00Z");
const h = (over: Partial<Parameters<typeof eventPhases>[0]>) => ({
  status: "live" as Parameters<typeof eventPhases>[0]["status"],
  registrationOpensAt: new Date("2026-12-01T00:00:00Z"),
  registrationClosesAt: null,
  startsAt: new Date("2027-01-01T10:00:00Z"),
  endsAt: new Date("2027-01-03T18:00:00Z"),
  submissionDeadline: new Date("2027-01-03T12:00:00Z"),
  ...over,
});
const states = (p: ReturnType<typeof eventPhases>) => p.map((x) => `${x.key}:${x.state}`).join(" ");

describe("eventPhases", () => {
  it("registration is the current phase before the start", () => {
    expect(states(eventPhases(h({ status: "registration" }), now))).toBe(
      "registration:now build:todo submission:todo judging:todo results:todo",
    );
  });
  it("building while live and far from the deadline", () => {
    expect(states(eventPhases(h({}), now))).toBe(
      "registration:done build:now submission:todo judging:todo results:todo",
    );
  });
  it("the last hours before the deadline are the submission phase", () => {
    expect(states(eventPhases(h({}), new Date("2027-01-03T08:00:00Z")))).toBe(
      "registration:done build:done submission:now judging:todo results:todo",
    );
  });
  it("judging and results follow the status the organizer sets", () => {
    expect(states(eventPhases(h({ status: "judging" }), now))).toBe(
      "registration:done build:done submission:done judging:now results:todo",
    );
    expect(states(eventPhases(h({ status: "finished" }), now))).toBe(
      "registration:done build:done submission:done judging:done results:now",
    );
  });
});

describe("visibility", () => {
  it("project links go public after the deadline or once judging starts", () => {
    expect(projectsArePublic(h({}), now)).toBe(false);
    expect(projectsArePublic(h({}), new Date("2027-01-03T12:00:00Z"))).toBe(true);
    expect(projectsArePublic(h({ status: "judging" }), now)).toBe(true);
  });
  it("scores are public from judging on", () => {
    expect(scoresArePublic({ status: "live" })).toBe(false);
    expect(scoresArePublic({ status: "judging" })).toBe(true);
    expect(scoresArePublic({ status: "finished" })).toBe(true);
  });
});
