import { describe, expect, it } from "vitest";
import { extraPrize } from "./prize";

const MAIN = "Miesto v akcelerátore";

describe("extraPrize", () => {
  it("hides a category prize that only repeats the main prize", () => {
    expect(extraPrize(MAIN, MAIN)).toBeNull();
    expect(extraPrize("  miesto v akcelerátore ", MAIN)).toBeNull();
  });

  it("keeps a category's own prize", () => {
    expect(extraPrize("Mentoring", MAIN)).toBe("Mentoring");
    expect(extraPrize("Mentoring", null)).toBe("Mentoring");
  });

  it("treats empty as no prize", () => {
    for (const p of [null, undefined, "  "]) expect(extraPrize(p, MAIN)).toBeNull();
  });
});
