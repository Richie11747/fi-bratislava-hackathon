import { describe, expect, it } from "vitest";
import { setupChecklist } from "./setup-checklist";

const empty: Parameters<typeof setupChecklist>[0] = {
  startsAt: null,
  submissionDeadline: null,
  registrationClosesAt: null,
  legalMissing: 3,
  factsMissing: 2,
  categoryCount: 0,
  criterionCount: 0,
  judgeCount: 0,
  agendaCount: 0,
};

describe("setupChecklist", () => {
  it("a fresh hackathon has everything open", () => {
    expect(setupChecklist(empty).every((i) => !i.done)).toBe(true);
  });

  it("dates count only when all three are set", () => {
    const d = new Date();
    const dates = (x: Partial<typeof empty>) => setupChecklist({ ...empty, ...x })[2]!.done;
    expect(dates({ startsAt: d, submissionDeadline: d })).toBe(false);
    expect(dates({ startsAt: d, submissionDeadline: d, registrationClosesAt: d })).toBe(true);
  });

  it("hides the platform's own facts from a host", () => {
    expect(setupChecklist({ ...empty, legalMissing: null })).toHaveLength(setupChecklist(empty).length - 1);
  });

  it("a complete setup is all done", () => {
    const d = new Date();
    const full = {
      startsAt: d,
      submissionDeadline: d,
      registrationClosesAt: d,
      legalMissing: 0,
      factsMissing: 0,
      categoryCount: 3,
      criterionCount: 4,
      judgeCount: 1,
      agendaCount: 5,
    };
    expect(setupChecklist(full).every((i) => i.done)).toBe(true);
  });
});
