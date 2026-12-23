import { describe, expect, it } from "vitest";
import { missingItems, submissionChecklist, submissionValues } from "./submission-checklist";

const empty = submissionValues(null);
const keys = (items: { key: string }[]) => items.map((i) => i.key);

describe("submissionChecklist", () => {
  it("puts the items picked by the organizers first and reports the missing ones", () => {
    const list = submissionChecklist(["demoUrl", "repoUrl"], { ...empty, repoUrl: true });
    expect(keys(list.filter((i) => i.required))).toEqual(["repoUrl", "demoUrl"]);
    expect(list.slice(0, 2).every((i) => i.required)).toBe(true);
    expect(keys(missingItems(list))).toEqual(["demoUrl"]);
  });

  it("optional items never block", () => {
    expect(missingItems(submissionChecklist(["summary"], { ...empty, summary: true }))).toEqual([]);
  });

  it("without a choice a repository or a demo is enough", () => {
    expect(keys(missingItems(submissionChecklist([], empty)))).toEqual(["repoUrl"]);
    expect(missingItems(submissionChecklist([], { ...empty, demoUrl: true }))).toEqual([]);
    expect(missingItems(submissionChecklist([], { ...empty, repoUrl: true }))).toEqual([]);
  });

  it("ignores unknown keys from the database", () => {
    expect(keys(missingItems(submissionChecklist(["old_item"], empty)))).toEqual(["repoUrl"]);
  });
});
