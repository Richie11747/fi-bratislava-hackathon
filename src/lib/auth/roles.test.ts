import { describe, expect, it } from "vitest";
import { hasRole, safeNextPath, roleChangeProblem } from "./roles";

describe("hasRole", () => {
  it("grants equal and lower roles", () => {
    expect(hasRole("organizer", "judge")).toBe(true);
    expect(hasRole("judge", "judge")).toBe(true);
    expect(hasRole("admin", "organizer")).toBe(true);
  });

  it("denies higher roles and missing roles", () => {
    expect(hasRole("participant", "judge")).toBe(false);
    expect(hasRole("judge", "organizer")).toBe(false);
    expect(hasRole(null, "participant")).toBe(false);
    expect(hasRole(undefined, "participant")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("keeps same-origin relative paths", () => {
    expect(safeNextPath("/hackathons/spring-2027/team")).toBe("/hackathons/spring-2027/team");
    expect(safeNextPath("/event/teams?q=ai&looking=1#top")).toBe("/event/teams?q=ai&looking=1#top");
  });

  it("rejects external and protocol-relative targets", () => {
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(safeNextPath("/\t/evil.example")).toBe("/dashboard");
    expect(safeNextPath("/\n/evil.example")).toBe("/dashboard");
    expect(safeNextPath("/\t\\evil.example")).toBe("/dashboard");
    expect(safeNextPath("/.//evil.example")).toBe("/dashboard");
    expect(safeNextPath("")).toBe("/dashboard");
    expect(safeNextPath(null)).toBe("/dashboard");
  });
});

describe("roleChangeProblem", () => {
  const org = { id: "o", role: "organizer" as const };
  const admin = { id: "a", role: "admin" as const };

  it("lets an organizer manage people below and make another organizer", () => {
    expect(roleChangeProblem(org, { id: "p", role: "participant" }, "judge")).toBeNull();
    expect(roleChangeProblem(org, { id: "j", role: "judge" }, "participant")).toBeNull();
    expect(roleChangeProblem(org, { id: "p", role: "participant" }, "organizer")).toBeNull();
  });

  it("refuses the own role, peers and roles above the actor", () => {
    expect(roleChangeProblem(org, { id: "o", role: "organizer" }, "participant")).toMatch(/Vlastnú/);
    expect(roleChangeProblem(org, { id: "o2", role: "organizer" }, "participant")).toMatch(/iba admin/);
    expect(roleChangeProblem(org, { id: "p", role: "participant" }, "admin")).toMatch(/Vyššiu/);
    expect(roleChangeProblem({ id: "x", role: null }, { id: "p", role: "participant" }, "mentor")).not.toBeNull();
  });

  it("lets an admin change organizers", () => {
    expect(roleChangeProblem(admin, { id: "o", role: "organizer" }, "participant")).toBeNull();
  });
});
