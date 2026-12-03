import { expect, test } from "@playwright/test";
import {
  expectHeaderCountRollAfterAdd,
  expectNoHeaderCountTicker,
  headerCartButton,
  PDP_BLACK,
  readHeaderCartAria,
  readHeaderCartVisual,
  skipPreloader,
  waitForChrome,
} from "./support/atc-motion-helpers";

test.describe("header cart count roll (mobile)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
  });

  test("addLine: aria is canonical immediately; badge rolls after adding beat", async ({
    page,
  }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);

    await expect(headerCartButton(page).first()).toHaveAttribute(
      "aria-label",
      "Cart (0)",
    );

    await page.locator(".pdp-size").filter({ hasText: /^M$/ }).click();
    await page.locator("button.pdp-atc").first().click();

    await expectHeaderCountRollAfterAdd(page, { from: "0", to: "1" });
  });

  test("drawer quantity +/- updates aria and badge without a ticker", async ({
    page,
  }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);

    const cart = headerCartButton(page).first();
    await page.locator(".pdp-size").filter({ hasText: /^M$/ }).click();
    await page.locator("button.pdp-atc").first().click();
    await expectHeaderCountRollAfterAdd(page, { from: "0", to: "1" });

    await cart.click();
    await expect(page.locator("#cart-drawer-title")).toContainText("1");

    const increase = page.getByRole("button", { name: /Increase quantity for/i });
    await increase.click();
    await expect(cart).toHaveAttribute("aria-label", "Cart (2)");
    await expect(page.locator("#cart-drawer-title")).toContainText("2");
    const afterPlus = await readHeaderCartVisual(page);
    expect(afterPlus.text).toBe("2");
    await expectNoHeaderCountTicker(page);

    const decrease = page.getByRole("button", { name: /Decrease quantity for/i });
    await decrease.click();
    await expect(cart).toHaveAttribute("aria-label", "Cart (1)");
    await expectNoHeaderCountTicker(page);
  });
});

test.describe("header cart count roll (reduced motion)", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
  });

  test("addLine updates aria and visible count immediately with no ticker", async ({
    page,
  }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);

    const cart = headerCartButton(page).first();
    await page.locator(".pdp-size").filter({ hasText: /^M$/ }).click();
    await page.locator("button.pdp-atc").first().click();

    await expect(cart).toHaveAttribute("aria-label", "Cart (1)");
    const visual = await readHeaderCartVisual(page);
    expect(visual.text).toBe("1");
    await expectNoHeaderCountTicker(page);
    expect(await readHeaderCartAria(page)).toBe("Cart (1)");
  });
});