import { describe, expect, it } from "vitest";
import { parseLocalDateTime, toLocalInputValue } from "./time";

describe("Bratislava time conversion", () => {
  it("parses winter time (CET, UTC+1)", () => {
    expect(parseLocalDateTime("2027-03-16T18:00")?.toISOString()).toBe("2027-03-16T17:00:00.000Z");
  });
  it("parses summer time (CEST, UTC+2)", () => {
    expect(parseLocalDateTime("2027-06-09T18:00")?.toISOString()).toBe("2027-06-09T16:00:00.000Z");
  });
  it("rejects malformed input", () => {
    expect(parseLocalDateTime("16.3.2027 18:00")).toBeNull();
    expect(parseLocalDateTime("")).toBeNull();
  });
  it("round-trips through the input format", () => {
    for (const v of ["2027-03-16T18:00", "2027-06-09T09:30", "2027-10-31T23:45"]) {
      expect(toLocalInputValue(parseLocalDateTime(v))).toBe(v);
    }
    expect(toLocalInputValue(null)).toBe("");
  });
});
