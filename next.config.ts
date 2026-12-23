import type { NextConfig } from "next";

/**
 * Security headers on every response. Pages get the full CSP with a nonce from src/proxy.ts (lib/csp.ts);
 * this baseline also covers API routes and files: no framing (clickjacking), no plugins, no <base> hijack.
 */
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  // `npm run demo` keeps its build apart from dev (scripts/demo.mjs)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // the user folder has its own package-lock.json: pin the project root so tracing doesn't pick it up
  outputFileTracingRoot: process.cwd(),
  // demo database (lib/demo/db.ts) loads its WASM/data files at runtime; do not bundle it
  serverExternalPackages: ["@electric-sql/pglite"],
  experimental: {
    // Pitch decks (up to 20 MB) go through a server action only in demo mode; with Supabase the browser uploads
    // them straight to storage (lib/storage.ts), so the server doesn't accept big requests from anyone.
    serverActions: { bodySizeLimit: process.env.DATABASE_URL ? "1mb" : "21mb" },
  },
  // its "Rendering…" badge is a role="status" too and would confuse the e2e tests
  ...(process.env.E2E ? { devIndicators: false as const } : {}),
  // the list of hackathons is the home page now; old links keep their filter
  async redirects() {
    return [{ source: "/hackathons", destination: "/#hackathon", permanent: false }];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
