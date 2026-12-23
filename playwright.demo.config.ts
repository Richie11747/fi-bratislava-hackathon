import { defineConfig, devices } from "@playwright/test";

/** Dress rehearsal (`npm run demo:check`): the exact server used at a meeting, clicked through with the guide. */
const BASE_URL = `http://localhost:${process.env.DEMO_PORT ?? 3130}`;

export default defineConfig({
  testDir: "./e2e-demo",
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  outputDir: "test-results/demo",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: BASE_URL,
    locale: "sk-SK",
    timezoneId: "Europe/Bratislava",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node scripts/demo.mjs",
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: false,
    timeout: 600_000,
  },
});
