import { expect, test } from "@playwright/test";
import {
  PDP_BLACK,
  skipPreloader,
  waitForChrome,
  waitForPdpAtcReady,
} from "./support/atc-motion-helpers";

const sizeM = (page: import("@playwright/test").Page) =>
  page.locator(".pdp-size").filter({ hasText: /^M$/ });

test.describe("PDP size buttons gated on ATC ready", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
  });

  test("SSR HTML ships in-stock size buttons disabled", async ({ request }) => {
    const res = await request.get(PDP_BLACK);
    expect(res.ok()).toBe(true);
    const html = await res.text();
    expect(html).toContain('data-atc-sizes-ready="false"');
    expect(html).toMatch(
      /<button[^>]*class="[^"]*pdp-size[^"]*"[^>]*\bdisabled\b[^>]*>[\s\n]*M\b/i,
    );
  });

  test("size buttons stay disabled when client scripts are blocked", async ({
    page,
    context,
  }) => {
    await context.route(/\/_next\/static\/chunks\//, (route) => route.abort());
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await expect(sizeM(page)).toBeDisabled();
    await expect(page.locator(".pdp-sizes")).toHaveAttribute(
      "data-atc-sizes-ready",
      "false",
    );
  });

  test("clicking size M after ATC ready sets aria-pressed", async ({ page }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);
    const m = sizeM(page);
    await expect(m).toBeEnabled();
    await expect(page.locator(".pdp-sizes")).toHaveAttribute(
      "data-atc-sizes-ready",
      "true",
    );
    await m.click();
    await expect(m).toHaveAttribute("aria-pressed", "true");
  });
});