import { defineConfig, devices } from "@playwright/test";

const port = process.env.E2E_PORT ?? "3120";
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "*.spec.mjs",
  timeout: 30000,
  fullyParallel: false,
  reporter: "list",
  use: { baseURL: process.env.E2E_URL ?? `http://127.0.0.1:${port}`, trace: "retain-on-failure" },
  // The RSVP API is mocked in the browser, so these tests never write to Google Sheets.
  webServer: process.env.E2E_URL ? undefined : { command: `npm run build && npm run start -- --port ${port}`, url: `http://127.0.0.1:${port}`, reuseExistingServer: true, timeout: 300000 },
  projects: [
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
  ],
});
