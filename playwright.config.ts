import { defineConfig, devices } from "@playwright/test";

const devPort = process.env.PLAYWRIGHT_DEV_PORT ?? "3100";
const baseURL = `http://localhost:${devPort}`;

function chromiumLaunchOptions() {
  const chrome = process.env.PLAYWRIGHT_CHROME?.trim();
  if (!chrome) {
    return { args: ["--no-sandbox"] };
  }
  return { executablePath: chrome, args: ["--no-sandbox"] };
}

const chromiumDesktopUse = {
  browserName: "chromium" as const,
  viewport: { width: 1440, height: 900 },
  hasTouch: false,
  launchOptions: chromiumLaunchOptions(),
};

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: "list",
  timeout: 60_000,
  use: {
    baseURL,
    trace: "off",
  },
  webServer: {
    command: `npx next dev --port ${devPort}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      NEXT_PUBLIC_E2E: "1",
    } as Record<string, string>,
  },
  projects: [
    {
      name: "iphone-13-pro-max",
      testIgnore: [
        "**/pdp-colourway-cold.spec.ts",
        "**/pdp-colourway-timing.spec.ts",
        "**/pdp-gallery-cls.spec.ts",
        "**/shop-entry.spec.ts",
        "**/pdp-size-guide-mobile.spec.ts",
      ],
      grepInvert: /@header-desktop/,
      use: {
        ...devices["iPhone 13 Pro Max"],
        browserName: "webkit",
      },
    },
    {
      name: "chromium-desktop",
      testMatch: "**/pdp-colourway-cold.spec.ts",
      use: chromiumDesktopUse,
    },
    {
      name: "chromium-desktop-header",
      testMatch: "**/header-cart-on-add.spec.ts",
      grep: /@header-desktop/,
      use: chromiumDesktopUse,
    },
    {
      name: "chromium-shop-entry",
      testMatch: "**/shop-entry.spec.ts",
      grepInvert: /mobile menu/,
      use: chromiumDesktopUse,
    },
    {
      name: "chromium-shop-entry-mobile",
      testMatch: "**/shop-entry.spec.ts",
      grep: /mobile menu/,
      use: {
        ...chromiumDesktopUse,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
      },
    },
    {
      name: "chromium-pdp-size-guide-mobile",
      testMatch: "**/pdp-size-guide-mobile.spec.ts",
      use: {
        ...chromiumDesktopUse,
        hasTouch: true,
      },
    },
  ],
});