import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against demo mode (local PGlite database, demo sign-in).
 * Every run starts `next dev` on its own port with a fresh copy of the demo data in .e2e-data/,
 * so the tests never touch your .demo-data/ or a real Supabase project.
 * The scenarios share that one database and change it, so they run one after another, in file order.
 */
const PORT = 3200;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  // dev mode compiles each route on first visit: give the first clicks time, also on a busy computer
  timeout: 240_000,
  expect: { timeout: 60_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    locale: "sk-SK",
    timezoneId: "Europe/Bratislava",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `node -e "require('fs').rmSync('.e2e-data',{recursive:true,force:true})" && npx next dev -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      // Set (even empty) variables win over .env.local, so a configured Supabase or Resend is never used here.
      DATABASE_URL: "",
      E2E: "1",
      DEMO_MODE: "1",
      DEMO_DATA_DIR: ".e2e-data",
      // own build folder: a running `npm run dev` (which locks .next/) doesn't stop the tests
      NEXT_DIST_DIR: ".next-e2e",
      RESEND_API_KEY: "",
      NEXT_PUBLIC_SITE_URL: BASE_URL,
    },
  },
});
