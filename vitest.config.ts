import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./src/test/server-only-stub.ts", import.meta.url)),
    },
  },
  // PGlite suites (real Postgres in WASM) take a while to start, more so when several run at once
  test: { environment: "node", include: ["src/**/*.test.ts"], hookTimeout: 60_000 },
});
