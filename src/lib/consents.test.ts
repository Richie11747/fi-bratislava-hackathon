import { describe, expect, it } from "vitest";
import { consentTimes, offeredConsents } from "./consents";

const now = new Date("2026-12-15T12:00:00Z");
const earlier = new Date("2026-12-01T12:00:00Z");
const none = { newsletter: false, media: false, partners: false };

describe("consents", () => {
  it("offers the partner consent only when partners are named", () => {
    expect(offeredConsents([])).toEqual(["newsletter", "media"]);
    expect(offeredConsents(["Firma"])).toContain("partners");
  });

  it("stores nothing unless ticked", () => {
    expect(consentTimes(none, null, now)).toEqual({
      newsletterConsentAt: null,
      mediaConsentAt: null,
      partnersConsentAt: null,
    });
  });

  it("keeps the original time of a consent that stays and clears a withdrawn one", () => {
    const before = { newsletterConsentAt: earlier, mediaConsentAt: earlier, partnersConsentAt: null };
    expect(consentTimes({ ...none, newsletter: true }, before, now)).toEqual({
      newsletterConsentAt: earlier,
      mediaConsentAt: null,
      partnersConsentAt: null,
    });
  });

  it("ignores a consent that was not offered", () => {
    expect(consentTimes({ ...none, partners: true }, null, now, ["newsletter", "media"]).partnersConsentAt).toBeNull();
  });
});
