import { expect, test } from "@playwright/test";
import {
  headerCartButton,
  PDP_BLACK,
  skipPreloader,
  waitForChrome,
} from "./support/atc-motion-helpers";

const mainAtc = (page: import("@playwright/test").Page) =>
  page.locator("button.pdp-atc").first();
const stickyAtc = (page: import("@playwright/test").Page) =>
  page.locator("button.pdp-sticky__atc");

async function selectSizeM(page: import("@playwright/test").Page) {
  await page.locator(".pdp-size").filter({ hasText: /^M$/ }).click();
}

async function revealStickyAtc(page: import("@playwright/test").Page) {
  const main = mainAtc(page);
  await main.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.95)));
  await expect(stickyAtc(page)).toBeVisible({ timeout: 10_000 });
  await expect(stickyAtc(page)).not.toHaveAttribute("data-hidden", "true");
}

test.describe("PDP add-to-cart motion (mobile)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
  });

  test("main ATC crossfades adding… then added with busy lock", async ({ page }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await selectSizeM(page);

    const main = mainAtc(page);
    await expect(main).toHaveText(/add to cart/i);
    await main.click();

    await expect(main).toHaveAttribute("aria-busy", "true");
    await expect(main).toHaveAttribute("aria-disabled", "true");
    await expect(main).toContainText(/adding/i);

    await expect(main).toContainText(/added/i, { timeout: 2_500 });
    await expect(main).toHaveAttribute("aria-busy", "true");

    await expect(main).toHaveText(/add to cart/i, { timeout: 3_500 });
    await expect(main).not.toHaveAttribute("aria-disabled", "true");
  });

  test("rapid repeat activations commit only one addLine", async ({ page }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await selectSizeM(page);

    const main = mainAtc(page);
    await main.click();
    await main.click({ force: true });
    await main.click({ force: true });

    await expect(headerCartButton(page).first()).toHaveAttribute(
      "aria-label",
      "Cart (1)",
      { timeout: 5_000 },
    );
  });

  test("sticky and main share one phase (second control locked during cycle)", async ({
    page,
  }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await selectSizeM(page);

    const main = mainAtc(page);
    await main.click();
    await expect(main).toContainText(/adding/i);

    await revealStickyAtc(page);
    const sticky = stickyAtc(page);
    await expect(sticky).toHaveAttribute("aria-disabled", "true");
    await sticky.click({ force: true });

    await expect(headerCartButton(page).first()).toHaveAttribute(
      "aria-label",
      "Cart (1)",
      { timeout: 5_000 },
    );
  });

  test("sticky ATC follows the same adding→added labels", async ({ page }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await selectSizeM(page);
    await revealStickyAtc(page);

    const sticky = stickyAtc(page);
    await sticky.click();
    await expect(sticky).toHaveAttribute("aria-busy", "true");
    await expect(sticky).toContainText(/adding/i);
    await expect(sticky).toContainText(/added/i, { timeout: 2_500 });
  });

  test("polite live region announces adding then added", async ({ page }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await selectSizeM(page);

    const live = page.locator('.pdp-panel [aria-live="polite"]').first();
    await expect(live).toBeAttached();

    await mainAtc(page).click();
    await expect(live).toContainText(/adding/i, { timeout: 2_000 });
    await expect(live).toContainText(/added/i, { timeout: 3_000 });
  });
});