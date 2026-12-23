import { describe, expect, it } from "vitest";
import { moveInList, nextEditionDates, uniqueSlug } from "./edition";

const d = (s: string) => new Date(s);

describe("nextEditionDates", () => {
  it("moves every date by the same amount", () => {
    const out = nextEditionDates(
      {
        registrationOpensAt: d("2026-11-01T10:00:00Z"),
        registrationClosesAt: d("2026-12-10T10:00:00Z"),
        startsAt: d("2026-12-12T09:00:00Z"),
        submissionDeadline: d("2026-12-14T15:00:00Z"),
        endsAt: d("2026-12-14T18:00:00Z"),
      },
      d("2027-12-11T09:00:00Z"),
    );
    expect(out.startsAt).toEqual(d("2027-12-11T09:00:00Z"));
    expect(out.registrationOpensAt).toEqual(d("2027-10-31T10:00:00Z"));
    expect(out.submissionDeadline).toEqual(d("2027-12-13T15:00:00Z"));
    expect(out.endsAt).toEqual(d("2027-12-13T18:00:00Z"));
  });

  it("without an old start only the new start is set", () => {
    const out = nextEditionDates(
      {
        registrationOpensAt: d("2026-11-01"),
        registrationClosesAt: null,
        startsAt: null,
        submissionDeadline: null,
        endsAt: null,
      },
      d("2027-12-11T09:00:00Z"),
    );
    expect(out).toEqual({
      registrationOpensAt: null,
      registrationClosesAt: null,
      startsAt: d("2027-12-11T09:00:00Z"),
      submissionDeadline: null,
      endsAt: null,
    });
  });
});

describe("uniqueSlug", () => {
  it("adds a number only when needed", () => {
    expect(uniqueSlug("fi-2027", new Set())).toBe("fi-2027");
    expect(uniqueSlug("fi-2027", new Set(["fi-2027", "fi-2027-2"]))).toBe("fi-2027-3");
  });
});

describe("moveInList", () => {
  it("swaps with the neighbour", () => {
    expect(moveInList(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveInList(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"]);
  });

  it("does nothing at the ends or for an unknown id", () => {
    expect(moveInList(["a", "b"], "a", "up")).toEqual(["a", "b"]);
    expect(moveInList(["a", "b"], "b", "down")).toEqual(["a", "b"]);
    expect(moveInList(["a", "b"], "x", "up")).toEqual(["a", "b"]);
  });
});
