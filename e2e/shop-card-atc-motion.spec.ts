import { expect, test } from "@playwright/test";
import {
  headerCartButton,
  skipPreloader,
  waitForChrome,
} from "./support/atc-motion-helpers";

function dispatchBlackCard(page: import("@playwright/test").Page) {
  return page
    .locator(".land-card")
    .filter({ has: page.getByRole("link", { name: /dispatch black/i }) });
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
    await atc.click();

    await expect(atc).toContainText(/pick a size/i);
    await expect(card.locator(".land-sizes")).toHaveAttribute("data-need", "true");
    await expect(headerCartButton(page).first()).toHaveAttribute("aria-label", "Cart (0)");
  });

  test("rapid repeat land-atc clicks commit one addLine per lock cycle", async ({
    page,
  }) => {
    await page.goto("/#shop", { waitUntil: "domcontentloaded" });
    await waitForChrome(page);

    const card = dispatchBlackCard(page);
    await card.scrollIntoViewIfNeeded();
    await card.locator("button.land-size").filter({ hasText: /^M$/ }).click();

    const atc = card.locator("button.land-atc");
    await atc.click();
    await atc.click({ force: true });
    await atc.click({ force: true });

    await expect(headerCartButton(page).first()).toHaveAttribute(
      "aria-label",
      "Cart (1)",
      { timeout: 5_000 },
    );
  });

  test("accepted add announces added on the card control", async ({ page }) => {
    await page.goto("/#shop", { waitUntil: "domcontentloaded" });
    await waitForChrome(page);

    const card = dispatchBlackCard(page);
    await card.scrollIntoViewIfNeeded();
    await card.locator("button.land-size").filter({ hasText: /^M$/ }).click();

    const atc = card.locator("button.land-atc");
    await expect(atc).toHaveAttribute("aria-live", "polite");
    await atc.click();
    await expect(atc).toContainText(/added/i, { timeout: 3_000 });
  });
});