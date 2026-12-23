import { describe, expect, it } from "vitest";
import { planAccountDeletion, type DeletionMembership } from "./account-deletion";

const m = (o: Partial<DeletionMembership>): DeletionMembership => ({
  teamId: "t1",
  hackathonStatus: "finished",
  isLeader: false,
  otherMemberIds: [],
  ...o,
});

describe("planAccountDeletion", () => {
  it("lets a participant without teams go", () => {
    expect(planAccountDeletion("participant", [])).toEqual({ ok: true, transfer: [], deleteTeams: [] });
  });

  it("refuses judges, mentors and organizers", () => {
    for (const role of ["judge", "mentor", "organizer", "admin"]) expect(planAccountDeletion(role, []).ok).toBe(false);
  });

  it("refuses while a hackathon of one of the user's teams is still running", () => {
    for (const s of ["registration", "live", "judging"])
      expect(planAccountDeletion("participant", [m({ hackathonStatus: s })]).ok).toBe(false);
  });

  it("refuses a host while their hackathon is running", () => {
    expect(planAccountDeletion("participant", [], ["live"]).ok).toBe(false);
    expect(planAccountDeletion("participant", [], ["draft", "finished"]).ok).toBe(true);
  });

  it("hands leadership to the oldest other member, deletes teams the user was alone in", () => {
    expect(
      planAccountDeletion("participant", [
        m({ teamId: "a", isLeader: true, otherMemberIds: ["u2", "u3"] }),
        m({ teamId: "b", isLeader: true }),
        m({ teamId: "c", isLeader: false, otherMemberIds: ["u9"] }),
      ]),
    ).toEqual({ ok: true, transfer: [{ teamId: "a", newLeaderId: "u2" }], deleteTeams: ["b"] });
  });
});
