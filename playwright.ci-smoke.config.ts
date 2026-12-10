import { defineConfig, devices } from "@playwright/test";

/**
 * CI-only mobile smoke. Does not replace playwright.config.ts (local next dev).
 * Run: npx playwright test --config=playwright.ci-smoke.config.ts --grep @smoke
 *
 * Product catalog is bundled in the Next app (lib/v4/products.ts), so these
 * tests do not mock API responses. The production build still points at the
 * sandbox API (https://api.crosswithswag.co.za/sandbox), never the live root.
 */
const port = process.env.PLAYWRIGHT_DEV_PORT ?? "3100";
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "e2e",
  grep: /@smoke/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : [["list"]],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npx next start --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium-pixel",
      use: {
        ...devices["Pixel 5"],
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        launchOptions: { args: ["--no-sandbox"] },
      },
    },
    {
      name: "webkit-iphone-13",
      use: {
        ...devices["iPhone 13"],
        browserName: "webkit",
      },
    },
  ],
});
