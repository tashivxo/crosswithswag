import { expect, test } from "@playwright/test";
import {
  clickLandAtc,
  headerCartButton,
  selectLandSizeAndReady,
  skipPreloader,
  waitForChrome,
  waitForLandAtcReady,
} from "./support/atc-motion-helpers";

function dispatchBlackCard(page: import("@playwright/test").Page) {
  return page
    .locator(".land-card")
    .filter({ has: page.getByRole("link", { name: /dispatch black/i }) });
}

async function programmaticAtcClick(locator: import("@playwright/test").Locator) {
  await locator.evaluate((el) => {
    (el as HTMLButtonElement).click();
  });
}

test.describe("shop card add-to-cart motion (mobile)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
  });

  test("need-size flash surfaces pick-a-size hint for assistive tech", async ({
    page,
  }) => {
    await page.goto("/#shop", { waitUntil: "domcontentloaded" });
    await waitForChrome(page);

    const card = dispatchBlackCard(page);
    await card.scrollIntoViewIfNeeded();
    const atc = card.locator("button.land-atc");
    await waitForLandAtcReady(atc);
    await atc.click();

    await expect(atc).toContainText(/pick a size/i);
    await expect(card.locator(".land-sizes")).toHaveAttribute("data-need", "true");
    await expect(headerCartButton(page)).toHaveAttribute("aria-label", "Cart (0)");
  });

  test("rapid repeat land-atc clicks commit one addLine per lock cycle", async ({
    page,
  }) => {
    await page.goto("/#shop", { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await page.clock.install();

    const card = dispatchBlackCard(page);
    await card.scrollIntoViewIfNeeded();
    await selectLandSizeAndReady(card, "M");

    const atc = card.locator("button.land-atc");
    await clickLandAtc(card);
    await expect(atc).toContainText(/adding/i);
    await expect(atc).toHaveAttribute("aria-disabled", "true");

    await programmaticAtcClick(atc);
    await programmaticAtcClick(atc);

    await expect(headerCartButton(page)).toHaveAttribute(
      "aria-label",
      "Cart (1)",
      { timeout: 5_000 },
    );

    await page.clock.runFor(2_000);
    await expect(atc).not.toHaveAttribute("aria-disabled", "true");
  });

  test("accepted add announces added on the card control", async ({ page }) => {
    await page.goto("/#shop", { waitUntil: "domcontentloaded" });
    await waitForChrome(page);

    const card = dispatchBlackCard(page);
    await card.scrollIntoViewIfNeeded();
    await selectLandSizeAndReady(card, "M");

    const atc = card.locator("button.land-atc");
    await expect(atc).toHaveAttribute("aria-live", "polite");
    await clickLandAtc(card);
    await expect(atc).toContainText(/added/i, { timeout: 3_000 });
  });

  test("size change during adding avoids idle add-to-cart while still locked", async ({
    page,
  }) => {
    await page.goto("/#shop", { waitUntil: "domcontentloaded" });
    await waitForChrome(page);

    const card = dispatchBlackCard(page);
    await card.scrollIntoViewIfNeeded();
    await selectLandSizeAndReady(card, "M");

    const atc = card.locator("button.land-atc");
    await clickLandAtc(card);
    await expect(atc).toContainText(/adding/i);
    await expect(atc).toHaveAttribute("aria-disabled", "true");

    await card.locator("button.land-size").filter({ hasText: /^L$/ }).click();
    await expect(card.locator("button.land-size[aria-pressed='true']")).toHaveText("L");

    await expect(atc).toHaveAttribute("aria-disabled", "true");
    await expect(atc).not.toContainText(/add to cart/i);
    await expect(atc).not.toHaveAttribute("data-state", "idle");
    await expect(atc).toContainText(/adding/i);
  });
});