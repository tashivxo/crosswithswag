import { expect, type Locator, type Page } from "@playwright/test";

export const PDP_BLACK = "/current?product=product-express-dispatch-black";

export async function skipPreloader(page: Page) {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem("swag:preloader-seen", "1");
    } catch {
      /* ignore */
    }
  });
}

export async function waitForChrome(page: Page) {
  await page.locator("#preloader.gone").waitFor({ timeout: 15_000 }).catch(() => {});
}

export function headerCartButton(page: Page): Locator {
  return page.locator("button.burger.site-header__cart, .site-nav__link[aria-label^='Cart']");
}

export type HeaderCartVisual = {
  text: string;
  ticking: string | null;
  outgoing: string | null;
  incoming: string | null;
};

export async function readHeaderCartVisual(page: Page): Promise<HeaderCartVisual> {
  const count = page.locator(".site-header__cart-count").first();
  return count.evaluate((el) => ({
    text: (el.textContent ?? "").trim(),
    ticking: el.getAttribute("data-header-cart-count-ticking"),
    outgoing:
      el.querySelector('[data-cart-count-role="outgoing"]')?.textContent?.trim() ??
      null,
    incoming:
      el.querySelector('[data-cart-count-role="incoming"]')?.textContent?.trim() ??
      null,
  }));
}

export async function readHeaderCartAria(page: Page) {
  return headerCartButton(page).first().getAttribute("aria-label");
}

export function isTickerActive(visual: HeaderCartVisual) {
  if (visual.ticking === "true") return true;
  return visual.outgoing !== null && visual.incoming !== null;
}

/** After an addLine: aria updates immediately; roll starts after the adding beat. */
export async function expectHeaderCountRollAfterAdd(
  page: Page,
  opts: { from: string; to: string },
) {
  const cart = headerCartButton(page).first();
  await expect(cart).toHaveAttribute("aria-label", `Cart (${opts.to})`);

  await expect
    .poll(
      async () => {
        const visual = await readHeaderCartVisual(page);
        return isTickerActive(visual);
      },
      { timeout: 2_500, message: "header count ticker should animate after adding beat" },
    )
    .toBe(true);

  const mid = await readHeaderCartVisual(page);
  expect(
    mid.ticking === "true" && isTickerActive(mid),
    `ticker marker must reflect an active animation: ${JSON.stringify(mid)}`,
  ).toBe(true);

  await expect
    .poll(
      async () => {
        const visual = await readHeaderCartVisual(page);
        return visual.text === opts.to && !isTickerActive(visual);
      },
      { timeout: 2_500, message: "header count should settle on the new total" },
    )
    .toBe(true);
}

export async function expectNoHeaderCountTicker(page: Page) {
  const visual = await readHeaderCartVisual(page);
  expect(isTickerActive(visual)).toBe(false);
  expect(visual.ticking).not.toBe("true");
}