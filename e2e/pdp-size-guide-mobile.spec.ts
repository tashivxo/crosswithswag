import { expect, test, type Page } from "@playwright/test";
import {
  clickPdpAtc,
  headerCartButton,
  selectPdpSize,
  skipPreloader,
  waitForChrome,
  waitForPdpAtcReady,
} from "./support/atc-motion-helpers";

const PDP_PULSE = "/current?product=product-super-pulse";
const PDP_BLACK = "/current?product=product-express-dispatch-black";
const BLACK_PRICE = "R350";
const BLACK_TITLE = /product express/i;
const BLACK_CARD = /product express — dispatch black/i;
const popup = (page: Page) => page.locator("#size-guide.sg-popup");

async function waitForPdp(page: Page, path = PDP_PULSE) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await waitForChrome(page);
  await expect(page.locator("h1.pdp-title")).toBeVisible({ timeout: 15_000 });
  await expect(popup(page)).toBeAttached({ timeout: 15_000 });
}

async function centerIsInsidePopup(page: Page) {
  return page.evaluate(() => {
    const x = Math.round(window.innerWidth / 2);
    const y = Math.round(window.innerHeight / 2);
    const fromPoint = document.elementFromPoint(x, y);
    if (fromPoint?.closest(".sg-popup")) return true;
    if (document.elementsFromPoint(x, y).some((el) => el.closest(".sg-popup"))) {
      return true;
    }
    // Closed overlay is inert + pointer-events: none, so hit-testing skips it.
    // Still treat an opaque, visible shell over the viewport centre as covering.
    const shell = document.querySelector(".sg-popup");
    if (!(shell instanceof HTMLElement)) return false;
    const style = getComputedStyle(shell);
    if (style.display === "none" || style.visibility === "hidden") return false;
    if (Number.parseFloat(style.opacity || "1") === 0) return false;
    const bg = style.backgroundColor;
    const opaque =
      Boolean(bg) && bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)";
    if (!opaque) return false;
    const box = shell.getBoundingClientRect();
    return box.left <= x && x <= box.right && box.top <= y && y <= box.bottom;
  });
}

/** Title/price readable; viewport centre is not inside the size-guide overlay. */
async function assertPageNotCovered(
  page: Page,
  opts?: { title?: RegExp; price?: string },
) {
  await expect(page.locator("h1.pdp-title")).toBeVisible();
  if (opts?.title) {
    await expect(page.locator("h1.pdp-title")).toHaveText(opts.title);
  }
  await expect(page.locator(".pdp-price__amount")).toBeVisible();
  if (opts?.price) {
    await expect(page.locator(".pdp-price__amount")).toHaveText(opts.price);
  }
  expect(
    await centerIsInsidePopup(page),
    "viewport centre must not sit inside .sg-popup",
  ).toBe(false);
}

async function assertClosedPdpVisible(page: Page) {
  const shell = popup(page);
  await expect(page.locator("h1.pdp-title")).toBeVisible();
  await expect(shell).toHaveAttribute("data-open", "false");
  expect(
    await centerIsInsidePopup(page),
    "viewport centre must not sit inside .sg-popup",
  ).toBe(false);
  await expect(shell).toHaveCSS("visibility", "hidden");
  await expect(shell).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
}

async function openAndCloseSizeGuide(
  page: Page,
  afterClose: (page: Page) => Promise<void>,
) {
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
  await expect(shell).not.toHaveClass(/is-closing/);
  // Closed mobile shell delays visibility:hidden by --modal-close-dur.
  await expect(shell).toHaveCSS("visibility", "hidden");
  await afterClose(page);
}

test.describe("mobile PDP size-guide overlay @ 390px @smoke", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
  });

  test("homepage loads and a shop tap opens an uncovered PDP @smoke", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await expect(page.locator("#home-hero")).toBeVisible({ timeout: 15_000 });

    await page.goto("/#shop", { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    const card = page.getByRole("link", { name: BLACK_CARD });
    await card.scrollIntoViewIfNeeded();
    await card.click();
    await expect(page).toHaveURL(/product=product-express-dispatch-black/);
    await expect(popup(page)).toBeAttached({ timeout: 15_000 });
    await assertPageNotCovered(page, {
      title: BLACK_TITLE,
      price: BLACK_PRICE,
    });
  });

  test("direct PDP is not covered; size guide closes; size M adds to cart @smoke", async ({
    page,
  }) => {
    await waitForPdp(page, PDP_BLACK);
    await assertPageNotCovered(page, {
      title: BLACK_TITLE,
      price: BLACK_PRICE,
    });

    await openAndCloseSizeGuide(page, () =>
      assertPageNotCovered(page, {
        title: BLACK_TITLE,
        price: BLACK_PRICE,
      }),
    );

    await waitForPdpAtcReady(page);
    await selectPdpSize(page, "M");
    await clickPdpAtc(page);

    const cart = headerCartButton(page);
    await expect(cart).toHaveAttribute("aria-label", "Cart (1)", {
      timeout: 10_000,
    });
    await cart.click();
    await expect(page.locator(".cart-drawer__panel")).toHaveAttribute(
      "data-open",
      "true",
    );
    await expect(page.locator("#cart-drawer-title")).toContainText("1");
    await expect(page.locator(".cart-line__price")).toHaveText(BLACK_PRICE);
    await expect(page.locator(".cart-totals__value")).toHaveText(BLACK_PRICE);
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
    await openAndCloseSizeGuide(page, () => assertClosedPdpVisible(page));
  });
});
