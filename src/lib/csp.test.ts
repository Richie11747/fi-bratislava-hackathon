import { describe, expect, it } from "vitest";
import { buildCsp, createNonce } from "./csp";

const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";

describe("buildCsp", () => {
  const prod = buildCsp({ nonce: "abc", dev: false, supabaseUrl: "https://proj.supabase.co" });

  it("runs only scripts carrying the nonce (and what they load)", () => {
    expect(directive(prod, "script-src")).toBe("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(prod).not.toContain("unsafe-eval");
  });

  it("lets the browser talk to Supabase (REST and realtime) and Turnstile", () => {
    expect(directive(prod, "connect-src")).toContain("https://proj.supabase.co");
    expect(directive(prod, "connect-src")).toContain("wss://proj.supabase.co");
    expect(directive(prod, "frame-src")).toBe("frame-src https://challenges.cloudflare.com");
  });

  it("keeps clickjacking, plugin and <base> protection", () => {
    expect(prod).toContain("frame-ancestors 'none'");
    expect(prod).toContain("object-src 'none'");
    expect(prod).toContain("base-uri 'self'");
    expect(prod.endsWith("upgrade-insecure-requests")).toBe(true);
  });

  it("allows eval and hot reload only in development", () => {
    const dev = buildCsp({ nonce: "abc", dev: true });
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(directive(dev, "connect-src")).toContain("ws:");
    expect(dev).not.toContain("upgrade-insecure-requests");
  });
});

describe("createNonce", () => {
  it("is different every time", () => {
    const a = createNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(createNonce()).not.toBe(a);
  });
});
