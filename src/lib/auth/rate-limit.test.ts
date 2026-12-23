import { describe, expect, it } from "vitest";
import { createRateLimiter, windowVerdict } from "./rate-limit";

describe("createRateLimiter", () => {
  it("allows up to the limit, then blocks until the window ends", () => {
    const hit = createRateLimiter({ limit: 2, windowMs: 60_000 });
    expect(hit("a", 0).ok).toBe(true);
    expect(hit("a", 1_000).ok).toBe(true);
    expect(hit("a", 2_000)).toEqual({ ok: false, retryAfterSec: 58 });
    expect(hit("b", 2_000).ok).toBe(true); // other keys are independent
    expect(hit("a", 60_000).ok).toBe(true); // new window
  });
});

describe("windowVerdict", () => {
  const opts = { limit: 3, windowMs: 600_000 };
  it("passes up to the limit and reports the time left after it", () => {
    expect(windowVerdict({ windowStart: 0, count: 3 }, opts, 1_000)).toEqual({ ok: true });
    expect(windowVerdict({ windowStart: 0, count: 4 }, opts, 60_000)).toEqual({ ok: false, retryAfterSec: 540 });
  });
  it("never asks to wait less than a second", () => {
    expect(windowVerdict({ windowStart: 0, count: 9 }, opts, 600_000)).toEqual({ ok: false, retryAfterSec: 1 });
  });
});
