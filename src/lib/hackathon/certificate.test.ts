import { describe, expect, it } from "vitest";
import { certificateAward, isCertificateId } from "./certificate";

const base = {
  hackathonStatus: "finished",
  registrationStatus: "approved",
  submittedAt: new Date("2026-10-10T12:00:00Z"),
  rank: null,
  categoryWin: null,
};

describe("certificateAward", () => {
  it("is not issued before the hackathon is finished", () => {
    for (const s of ["draft", "registration", "live", "judging"])
      expect(certificateAward({ ...base, hackathonStatus: s })).toBeNull();
  });

  it("needs an approved registration and a submitted project", () => {
    expect(certificateAward({ ...base, registrationStatus: "withdrawn" })).toBeNull();
    expect(certificateAward({ ...base, registrationStatus: "pending" })).toBeNull();
    expect(certificateAward({ ...base, submittedAt: null })).toBeNull();
  });

  it("words the certificate by overall rank", () => {
    expect(certificateAward({ ...base, rank: 1 })?.kind).toBe("winner");
    expect(certificateAward({ ...base, rank: 3 })).toMatchObject({ kind: "podium", title: "3. miesto" });
    expect(certificateAward({ ...base, rank: 4 })).toMatchObject({ kind: "participant", title: "Účasť" });
    expect(certificateAward(base)?.kind).toBe("participant");
  });

  it("mentions a category win", () => {
    expect(certificateAward({ ...base, rank: 2, categoryWin: "Fintech" })?.line).toContain("Fintech");
    expect(certificateAward({ ...base, rank: 7, categoryWin: "Fintech" })).toMatchObject({ title: "Víťaz kategórie" });
  });
});

describe("isCertificateId", () => {
  it("accepts only UUIDs", () => {
    expect(isCertificateId("00000000-0000-4000-a000-000000000011")).toBe(true);
    expect(isCertificateId("abc")).toBe(false);
    expect(isCertificateId("' or 1=1 --")).toBe(false);
  });
});
