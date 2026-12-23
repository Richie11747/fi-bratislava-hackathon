import { describe, expect, it } from "vitest";
import { statusChangeNeedsOrganizer } from "./host";

describe("statusChangeNeedsOrganizer", () => {
  it("guards publishing and unpublishing", () => {
    for (const s of ["registration", "live", "judging", "finished"]) {
      expect(statusChangeNeedsOrganizer("draft", s)).toBe(true);
      expect(statusChangeNeedsOrganizer(s, "draft")).toBe(true);
    }
  });
  it("leaves the phases of a public hackathon to its host", () => {
    expect(statusChangeNeedsOrganizer("registration", "live")).toBe(false);
    expect(statusChangeNeedsOrganizer("live", "judging")).toBe(false);
    expect(statusChangeNeedsOrganizer("draft", "draft")).toBe(false);
  });
});
