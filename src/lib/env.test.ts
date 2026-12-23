import { describe, expect, it } from "vitest";
import { isDemoMode } from "./env";

describe("isDemoMode", () => {
  it("is on locally without a database and off with one", () => {
    expect(isDemoMode({ NODE_ENV: "development" })).toBe(true);
    expect(isDemoMode({ NODE_ENV: "development", DEMO_MODE: "0" })).toBe(false);
    expect(isDemoMode({ NODE_ENV: "development", DEMO_MODE: "1", DATABASE_URL: "postgres://x" })).toBe(false);
  });

  it("never turns itself on in production: a forgotten DATABASE_URL must not open password-less sign-in", () => {
    expect(isDemoMode({ NODE_ENV: "production" })).toBe(false);
    expect(isDemoMode({ NODE_ENV: "production", DEMO_MODE: "1" })).toBe(true);
  });
});
