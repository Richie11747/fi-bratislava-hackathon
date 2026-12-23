import { describe, expect, it } from "vitest";
import { LEGAL, missingHackathonFacts, organizerOf } from "./legal";

const empty = {
  organizerName: null,
  organizerSeat: null,
  organizerIco: null,
  organizerRegister: null,
  organizerEmail: null,
  mainPrize: null,
  prizeTerms: null,
};
const named = { ...empty, organizerName: "Jana", organizerSeat: "Nitra", organizerEmail: "jana@example.com" };

describe("the organizer of a hackathon", () => {
  it("is never the platform by default", () => {
    const operator = { ...LEGAL.operator };
    LEGAL.operator.name = "Sparke s. r. o.";
    try {
      expect(organizerOf(empty).name).toBeNull();
      expect(organizerOf(named).name).toBe("Jana");
    } finally {
      LEGAL.operator = operator;
    }
  });

  it("needs a name, a seat and an e-mail, but no IČO", () => {
    expect(missingHackathonFacts(empty)).toHaveLength(3);
    expect(missingHackathonFacts(named)).toEqual([]);
  });

  it("has to describe the prize it promises", () => {
    expect(missingHackathonFacts({ ...named, mainPrize: "500 €" })).toEqual(["podmienky ceny"]);
    expect(missingHackathonFacts({ ...named, mainPrize: "500 €", prizeTerms: "Prevodom." })).toEqual([]);
  });
});
