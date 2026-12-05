import { expect, test, type Page } from "@playwright/test";
import {
  armIncomingRollProbe,
  expectHeaderCountRollAfterAdd,
  expectIncomingRollAnimationStarted,
  expectNoHeaderCountTicker,
  HEADER_CART_ADDING_BEAT_MS,
  HEADER_CART_FIRST_ROLL_ONSET_MS,
  HEADER_CART_ROLL_MS,
  HEADER_CART_SECOND_ROLL_ONSET_MS,
  readCartIconBounce,
  emulateReducedMotion,
  expectIncomingRollDelayConfigured,
  headerCartButton,
  headerCartCountBadge,
  incomingRollWaapiOnset,
  isTickerActive,
  PDP_BLACK,
  readHeaderCartAria,
  readHeaderCartVisual,
  readIncomingAnimTiming,
  readIncomingRollProbe,
  readIncomingRollWaaPI,
  clickLandAtc,
  clickPdpAtc,
  selectLandSizeAndReady,
  selectPdpSize,
  skipPreloader,
  waitForChrome,
  waitForIncomingRollOnsetCount,
  waitForLandAtcReady,
  waitForPdpAtcReady,
} from "./support/atc-motion-helpers";

const ADDING_BEAT_MS = 180;
const SHOP = "/#shop";

function landCard(page: Page, name: RegExp) {
  return page.locator(".land-card").filter({ has: page.getByRole("link", { name }) });
}

async function readCartIconMotion(page: Page) {
  return headerCartButton(page).evaluate((btn) => {
    const svg = btn.querySelector(".site-header__cart-icon svg");
    if (!svg) return { translateY: 0, scale: 1 };
    const matrix = new DOMMatrixReadOnly(getComputedStyle(svg).transform);
    const scale = Math.hypot(matrix.a, matrix.b);
    return { translateY: matrix.m42, scale };
  });
}

function iconPastRest(motion: { translateY: number; scale: number }) {
  return Math.abs(motion.translateY) > 0.12 || motion.scale > 1.02;
}

function iconAtRest(motion: { translateY: number; scale: number }) {
  return Math.abs(motion.translateY) < 0.08 && motion.scale < 1.06;
}

function iconFullyAtRest(motion: { translateY: number; scale: number }) {
  return (
    Math.abs(motion.translateY) < 0.05 &&
    motion.scale > 0.98 &&
    motion.scale < 1.02
  );
}

async function seedCartQuantityNine(page: Page) {
  await page.goto(SHOP, { waitUntil: "domcontentloaded" });
  await waitForChrome(page);
  const black = landCard(page, /dispatch black/i);
  await black.scrollIntoViewIfNeeded();
  await selectLandSizeAndReady(black, "M");
  await clickLandAtc(black);
  const cart = headerCartButton(page);
  await expect(cart).toHaveAttribute("aria-label", "Cart (1)", { timeout: 10_000 });
  await cart.click();
  const plus = page.getByRole("button", { name: /Increase quantity for/i });
  for (let i = 0; i < 8; i += 1) await plus.click();
  await expect(cart).toHaveAttribute("aria-label", "Cart (9)");
  await page.locator(".cart-drawer__close").click();
}

test.describe("header cart count roll (mobile)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
    await armIncomingRollProbe(page);
  });

  test("addLine: aria is canonical immediately; badge rolls after adding beat", async ({
    page,
  }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);

    await expect(headerCartButton(page)).toHaveAttribute("aria-label", "Cart (0)");

    await selectPdpSize(page, "M");
    await clickPdpAtc(page);

    await expectHeaderCountRollAfterAdd(page, { from: "0", to: "1" });
  });

  test("drawer quantity +/- updates aria and badge without a ticker", async ({
    page,
  }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);

    const cart = headerCartButton(page);
    await selectPdpSize(page, "M");
    await clickPdpAtc(page);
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

test.describe("header cart reduced-motion toggle mid-roll", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
    await armIncomingRollProbe(page);
  });

  test("enabling reduce mid-roll snaps badge and cancels outgoing ticker", async ({
    page,
  }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);

    const cart = headerCartButton(page);
    await selectPdpSize(page, "M");
    await clickPdpAtc(page);
    await expect(cart).toHaveAttribute("aria-label", "Cart (1)");

    await expect
      .poll(async () => isTickerActive(await readHeaderCartVisual(page)), {
        timeout: HEADER_CART_FIRST_ROLL_ONSET_MS,
        message: "ticker should be active before reduced-motion toggle",
      })
      .toBe(true);

    await emulateReducedMotion(page, "reduce");
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => resolve());
          });
        }),
    );

    const snapped = await readHeaderCartVisual(page);
    expect(snapped.text, "immediate badge text after reduce").toBe("1");
    expect(snapped.outgoing, "immediate outgoing digit after reduce").toBeNull();
    expect(snapped.incoming, "immediate incoming digit after reduce").toBeNull();
    expect(isTickerActive(snapped), "immediate ticker after reduce").toBe(false);
    await expect(headerCartCountBadge(page)).toHaveText("1", { useInnerText: true });
    await expect(
      headerCartCountBadge(page).locator('[data-cart-count-role="outgoing"]'),
    ).toHaveCount(0);
    await expect(
      headerCartCountBadge(page).locator('[data-cart-count-role="incoming"]'),
    ).toHaveCount(0);
    await expect(headerCartCountBadge(page)).not.toHaveAttribute(
      "data-header-cart-count-ticking",
      "true",
    );

    for (let frame = 0; frame < 12; frame += 1) {
      const visual = await readHeaderCartVisual(page);
      const bounce = await readCartIconBounce(page);
      expect(visual.text, `frame ${frame} badge text`).toBe("1");
      expect(visual.outgoing, `frame ${frame} outgoing digit`).toBeNull();
      expect(visual.incoming, `frame ${frame} incoming digit`).toBeNull();
      expect(isTickerActive(visual), `frame ${frame} ticker`).toBe(false);
      expect(bounce.running, `frame ${frame} icon bounce`).toBe(false);
      await page.waitForTimeout(33);
    }
  });

  test("toggling reduce off after a mid-roll snap does not replay the add roll", async ({
    page,
  }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);

    const cart = headerCartButton(page);
    await selectPdpSize(page, "M");
    await clickPdpAtc(page);
    await expect(cart).toHaveAttribute("aria-label", "Cart (1)");

    await waitForIncomingRollOnsetCount(page, 1);
    const probeAtOnset = await readIncomingRollProbe(page);
    const startsAtSnap = probeAtOnset.animationStarts;

    await emulateReducedMotion(page, "reduce");
    await page.waitForTimeout(33);
    await expectNoHeaderCountTicker(page);

    await emulateReducedMotion(page, "no-preference");
    await page.waitForTimeout(HEADER_CART_ADDING_BEAT_MS + HEADER_CART_ROLL_MS);

    const visual = await readHeaderCartVisual(page);
    expect(visual.text).toBe("1");
    await expectNoHeaderCountTicker(page);

    const probeAfter = await readIncomingRollProbe(page);
    expect(probeAfter.animationStarts).toBe(startsAtSnap);
    expect(await incomingRollWaapiOnset(page)).toBe(false);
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
    await waitForPdpAtcReady(page);

    const cart = headerCartButton(page);
    await selectPdpSize(page, "M");
    await clickPdpAtc(page);

    await expect(cart).toHaveAttribute("aria-label", "Cart (1)");
    const visual = await readHeaderCartVisual(page);
    expect(visual.text).toBe("1");
    await expectNoHeaderCountTicker(page);
    expect(await readHeaderCartAria(page)).toBe("Cart (1)");
  });
});

test.describe("header cart ticker edge cases (mobile)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
    await armIncomingRollProbe(page);
  });

  test("second addLine during an active roll restarts the incoming animation", async ({
    page,
  }) => {
    await page.goto(SHOP, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    const black = landCard(page, /dispatch black/i);
    const white = landCard(page, /dispatch white/i);
    await black.scrollIntoViewIfNeeded();
    await selectLandSizeAndReady(black, "M");
    await selectLandSizeAndReady(white, "M");

    await clickLandAtc(black);
    await waitForIncomingRollOnsetCount(page, 1);

    await clickLandAtc(white);
    await expect(headerCartButton(page)).toHaveAttribute("aria-label", "Cart (2)");

    await expect
      .poll(
        async () => {
          const visual = await readHeaderCartVisual(page);
          const waa = await readIncomingRollWaaPI(page);
          return visual.incoming === "2" && Math.max(waa.delayMs, waa.cssDelayMs);
        },
        {
          timeout: HEADER_CART_FIRST_ROLL_ONSET_MS,
          message: "second add should mount incoming 2 with a fresh adding-beat delay",
        },
      )
      .toBeGreaterThanOrEqual(HEADER_CART_ADDING_BEAT_MS - 30);

    const visual = await readHeaderCartVisual(page);
    expect(visual.incoming).toBe("2");
    expectIncomingRollDelayConfigured(await readIncomingRollWaaPI(page));

    await waitForIncomingRollOnsetCount(page, 2);

    const probe = await readIncomingRollProbe(page);
    if (probe.animationStarts >= 2) {
      expect(probe.lastName).toMatch(/header-cart-count-in/);
      expect(probe.startsAt.length).toBeGreaterThanOrEqual(2);
      expect(probe.startsAt[1]! - probe.startsAt[0]!).toBeGreaterThan(
        HEADER_CART_ADDING_BEAT_MS * 0.25,
      );
    } else {
      expect(await incomingRollWaapiOnset(page)).toBe(true);
      expectIncomingRollDelayConfigured(await readIncomingRollWaaPI(page));
    }

    await expect
      .poll(
        async () => {
          const v = await readHeaderCartVisual(page);
          return v.text === "2" && !isTickerActive(v);
        },
        { timeout: HEADER_CART_SECOND_ROLL_ONSET_MS, message: "badge should settle on 2" },
      )
      .toBe(true);
  });

  test("9→10 roll keeps the incoming digit fully visible", async ({ page }) => {
    await seedCartQuantityNine(page);

    const white = landCard(page, /dispatch white/i);
    await white.scrollIntoViewIfNeeded();
    await selectLandSizeAndReady(white, "M");
    await clickLandAtc(white);

    await expect(headerCartButton(page)).toHaveAttribute("aria-label", "Cart (10)");
    await expectIncomingRollAnimationStarted(page);

    const sample = await readIncomingAnimTiming(page);
    expect(sample.widths.outgoing).toBeGreaterThan(0);
    expect(sample.widths.incoming).toBeGreaterThanOrEqual(sample.widths.outgoing);
    expect(sample.widths.incoming).toBeGreaterThanOrEqual(8);
    expect(sample.widths.badge).toBeGreaterThanOrEqual(sample.widths.incoming);
  });
});

test.describe("header cart add bounce (desktop)", { tag: "@header-desktop" }, () => {
  test.use({
    viewport: { width: 1440, height: 900 },
    hasTouch: false,
  });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
  });

  test("desktop confirmation bounce settles to neutral without hover", async ({
    page,
  }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);
    await selectPdpSize(page, "M");
    await clickPdpAtc(page);
    await expect(headerCartButton(page)).toHaveAttribute("aria-label", "Cart (1)");

    await expect
      .poll(
        async () => {
          const visual = await readHeaderCartVisual(page);
          return visual.text === "1" && !isTickerActive(visual);
        },
        { timeout: 5_000, message: "count ticker should finish before bounce settles" },
      )
      .toBe(true);

    await expect
      .poll(async () => iconFullyAtRest(await readCartIconMotion(page)), {
        timeout: 4_000,
        message:
          "cart icon should complete its confirmation bounce with near-1 scale and no hover",
      })
      .toBe(true);
  });

  test("desktop hover during programmed add bounce does not cut the icon short", async ({
    page,
  }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);
    await selectPdpSize(page, "M");
    await clickPdpAtc(page);
    await expect(headerCartButton(page)).toHaveAttribute("aria-label", "Cart (1)");

    const cart = headerCartButton(page);

    await expect
      .poll(
        async () => {
          const visual = await readHeaderCartVisual(page);
          const settled =
            visual.text === "1" && visual.ticking !== "true" && !isTickerActive(visual);
          const icon = await readCartIconMotion(page);
          return settled && iconPastRest(icon);
        },
        {
          timeout: 5_000,
          message:
            "wait for ticker to settle while the confirmation bounce is still visible",
        },
      )
      .toBe(true);

    const beforeHover = await readCartIconMotion(page);
    expect(iconPastRest(beforeHover)).toBe(true);

    await cart.hover();

    await expect
      .poll(
        async () => iconPastRest(await readCartIconMotion(page)),
        {
          timeout: 900,
          message:
            "pointer entry during confirmation bounce must not snap the icon to rest",
        },
      )
      .toBe(true);

    await page.mouse.move(0, 0);

    await expect
      .poll(async () => iconAtRest(await readCartIconMotion(page)), {
        timeout: 2_500,
        message: "icon should return to neutral transform after pointer leaves",
      })
      .toBe(true);
  });
});