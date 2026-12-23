import { afterEach, describe, expect, it, vi } from "vitest";
import { LEGAL } from "@/lib/legal";
import { registrationOnHold } from "./launch";

const complete = {
  organizerName: "Organizátor",
  organizerSeat: "Bratislava",
  organizerIco: null,
  organizerRegister: null,
  organizerEmail: "o@example.com",
  mainPrize: null,
  prizeTerms: null,
};
const before = structuredClone(LEGAL);

function fillLegal() {
  Object.assign(LEGAL.operator, { name: "x", seat: "x", ico: "x", register: "x" });
  Object.assign(LEGAL, {
    email: "x",
    callTool: "x",
    hosting: "x",
    conductContact: "x",
    eligibility: "x",
    juryDecides: "x",
  });
  LEGAL.processorContracts = true;
  LEGAL.effectiveFrom = "2027-01-01";
}

afterEach(() => {
  vi.unstubAllEnvs();
  Object.assign(LEGAL, structuredClone(before));
});

describe("registrationOnHold", () => {
  it("never holds the demo", () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(registrationOnHold(complete, false)).toBe(false);
  });

  it("holds a real server until everything is approved and filled in", () => {
    vi.stubEnv("DATABASE_URL", "postgres://example");
    expect(registrationOnHold(complete, true)).toBe(true); // the operator is missing
    fillLegal();
    expect(registrationOnHold(complete, false)).toBe(true); // not approved
    expect(registrationOnHold({ ...complete, organizerName: null }, true)).toBe(true);
    expect(registrationOnHold({ ...complete, mainPrize: "Cena" }, true)).toBe(true); // no prize terms
    expect(registrationOnHold(complete, true)).toBe(false);
  });
});
