import { expect, test, type Page } from "@playwright/test";
import { skipPreloader } from "./support/atc-motion-helpers";

const PDP_PULSE = "/current?product=product-super-pulse";
const popup = (page: Page) => page.locator("#size-guide.sg-popup");

async function waitForPdp(page: Page) {
  await page.goto(PDP_PULSE, { waitUntil: "domcontentloaded" });
  await page.locator("#preloader.gone").waitFor({ timeout: 15_000 }).catch(() => {});
  await expect(page.locator("h1.pdp-title")).toBeVisible({ timeout: 15_000 });
  await expect(popup(page)).toBeAttached({ timeout: 15_000 });
}

async function centerIsInsidePopup(page: Page) {
  return page.evaluate(() => {
    const el = document.elementFromPoint(
      Math.round(window.innerWidth / 2),
      Math.round(window.innerHeight / 2),
    );
    return Boolean(el?.closest(".sg-popup"));
  });
}

async function assertClosedPdpVisible(page: Page) {
  const shell = popup(page);
  await expect(page.locator("h1.pdp-title")).toBeVisible();
  await expect(shell).toHaveAttribute("data-open", "false");
  await expect(shell).toHaveCSS("visibility", "hidden");
  await expect(shell).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  expect(await centerIsInsidePopup(page)).toBe(false);
}

async function openAndCloseSizeGuide(page: Page) {
  await page.locator("button.pdp-size-guide").click();
  const shell = popup(page);
  await expect(shell).toHaveAttribute("data-open", "true");
  await expect(shell).toBeVisible();
  await expect(shell).toHaveCSS("visibility", "visible");
  await expect(shell).toHaveCSS("background-color", "rgb(245, 243, 231)");
  await expect(page.getByRole("heading", { name: /FIND YOUR/i })).toBeVisible();
  expect(await centerIsInsidePopup(page)).toBe(true);

  await page.locator(".sg-popup__close").click();
  await expect(shell).toHaveAttribute("data-open", "false", { timeout: 5_000 });
  await assertClosedPdpVisible(page);
}

test.describe("mobile PDP size-guide overlay @ 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
  });

  test("closed popup does not cover the PDP; guide opens and closes", async ({
    page,
  }) => {
    await waitForPdp(page);
    await assertClosedPdpVisible(page);
    await openAndCloseSizeGuide(page);
  });
});

test.describe("mobile PDP size-guide overlay @ 720px", () => {
  test.use({ viewport: { width: 720, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
  });

  test("closed popup does not cover the PDP; guide opens and closes", async ({
    page,
  }) => {
    await waitForPdp(page);
    await assertClosedPdpVisible(page);
    await openAndCloseSizeGuide(page);
  });
});
