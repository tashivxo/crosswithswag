import { expect, test } from "@playwright/test";
import {
  headerCartButton,
  PDP_BLACK,
  selectPdpSize,
  skipPreloader,
  waitForChrome,
  waitForPdpAtcReady,
} from "./support/atc-motion-helpers";

const PDP_WHITE = "/current?product=product-express-dispatch-white";

const mainAtc = (page: import("@playwright/test").Page) =>
  page.locator("button.pdp-atc").first();
const stickyAtc = (page: import("@playwright/test").Page) =>
  page.locator("button.pdp-sticky__atc");
const pdpLiveRegion = (page: import("@playwright/test").Page) =>
  page.locator('.pdp-panel [aria-live="polite"]').first();

async function selectSizeM(page: import("@playwright/test").Page) {
  await selectPdpSize(page, "M");
}

async function selectSize(
  page: import("@playwright/test").Page,
  size: string,
) {
  await selectPdpSize(page, size);
}

async function revealStickyAtc(page: import("@playwright/test").Page) {
  const main = mainAtc(page);
  await main.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.95)));
  const sticky = stickyAtc(page);
  const bar = page.locator(".pdp-sticky");
  await expect(sticky).toBeVisible({ timeout: 10_000 });
  await expect(bar).toBeVisible();
  await expect(bar).not.toHaveAttribute("data-hidden", "true");
}

/** React handler on a mounted control (visibility asserted elsewhere). */
async function programmaticAtcClick(locator: import("@playwright/test").Locator) {
  await locator.evaluate((el) => {
    (el as HTMLButtonElement).click();
  });
}

/** The off-stage ATC layer stays in the DOM under visibility: hidden. */
const VISIBLE_TEXT = { useInnerText: true } as const;

const addingToAddedMs = 180;
const addedHoldMs = 900;

async function readAtcStackWidth(
  button: import("@playwright/test").Locator,
): Promise<number> {
  const stack = button.locator("[data-atc-stack]");
  await expect(stack).toBeAttached();
  const box = await stack.boundingBox();
  expect(box).not.toBeNull();
  return box!.width;
}

function expectStackWidthsStable(widths: number[], tolerancePx = 0.5) {
  const [first, ...rest] = widths;
  for (const w of rest) {
    expect(Math.abs(w - first)).toBeLessThanOrEqual(tolerancePx);
  }
}

async function assertAtcStackWidthStableThroughMorph(
  page: import("@playwright/test").Page,
  button: import("@playwright/test").Locator,
) {
  const successLayer = button.locator("[data-atc-success-layer]");
  await expect(successLayer).toBeVisible();

  const stackWidths: number[] = [];
  stackWidths.push(await readAtcStackWidth(button));
  await page.clock.runFor(100);
  stackWidths.push(await readAtcStackWidth(button));
  await page.clock.runFor(100);
  stackWidths.push(await readAtcStackWidth(button));
  expectStackWidthsStable(stackWidths);

  await page.clock.runFor(Math.max(0, addingToAddedMs - 200));
  await expect(button).toContainText(/added/i, VISIBLE_TEXT);
  await expect(successLayer).toBeVisible();

  await page.clock.runFor(addedHoldMs);
  await expect(button).toHaveText(/add to cart/i, VISIBLE_TEXT);
  stackWidths.push(await readAtcStackWidth(button));
  expectStackWidthsStable(stackWidths);
}

test.describe("PDP add-to-cart motion (mobile)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await skipPreloader(page);
  });

  test("main ATC draws check then added with busy lock", async ({ page }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);
    await selectSizeM(page);

    const main = mainAtc(page);
    await expect(main).toHaveText(/add to cart/i, VISIBLE_TEXT);
    await page.clock.install();
    await main.click();

    await expect(main).toHaveAttribute("aria-busy", "true");
    await expect(main).not.toHaveAttribute("aria-disabled", "true");
    await expect(main.locator("[data-atc-check]")).toBeVisible();
    await expect(main).not.toContainText(/adding/i, VISIBLE_TEXT);

    await assertAtcStackWidthStableThroughMorph(page, main);
    await expect(main).not.toHaveAttribute("aria-disabled", "true");
  });

  test("rapid repeat activations commit only one addLine", async ({ page }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);
    await selectSizeM(page);

    const main = mainAtc(page);
    await main.click();
    await main.click({ force: true });
    await main.click({ force: true });

    await expect(headerCartButton(page)).toHaveAttribute(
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
    await waitForPdpAtcReady(page);
    await page.clock.install();
    await selectSizeM(page);

    const main = mainAtc(page);
    const sticky = stickyAtc(page);
    await expect(sticky).toBeAttached();

    await main.click();
    await expect(main).toHaveAttribute("aria-busy", "true");
    await expect(main.locator("[data-atc-check]")).toBeVisible();
    await expect(main).not.toContainText(/adding/i, VISIBLE_TEXT);

    // Do not scroll to reveal the sticky bar here — ~1080ms phase is shorter than reveal.
    // Sticky chrome visibility is covered by the sticky label crossfade test.
    await expect(main).not.toHaveAttribute("aria-disabled", "true");
    await expect(sticky).not.toHaveAttribute("aria-disabled", "true");
    await expect(sticky).toHaveAttribute("aria-busy", "true");

    await expect(headerCartButton(page)).toHaveAttribute(
      "aria-label",
      "Cart (1)",
      { timeout: 5_000 },
    );

    await programmaticAtcClick(sticky);
    await programmaticAtcClick(main);
    await expect(headerCartButton(page)).toHaveAttribute("aria-label", "Cart (1)");
  });

  test("sticky ATC follows the same check then added labels", async ({ page }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);
    await selectSizeM(page);
    await revealStickyAtc(page);

    const sticky = stickyAtc(page);
    await page.clock.install();
    await sticky.click();
    await expect(sticky).toHaveAttribute("aria-busy", "true");
    await expect(sticky).not.toHaveAttribute("aria-disabled", "true");
    await expect(sticky.locator("[data-atc-check]")).toBeVisible();
    await expect(sticky).not.toContainText(/adding/i, VISIBLE_TEXT);
    await assertAtcStackWidthStableThroughMorph(page, sticky);
  });

  test("polite live region announces adding then added", async ({ page }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);
    await selectSizeM(page);

    const live = pdpLiveRegion(page);
    await expect(live).toBeAttached();

    await mainAtc(page).click();
    await expect(live).toContainText(/adding/i, { timeout: 2_000 });
    await expect(live).toContainText(/added/i, { timeout: 3_000 });
  });

  test("colourway switch during add clears sold-out 3XL without extra cart line", async ({
    page,
  }) => {
    await page.goto(PDP_WHITE, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);
    await selectSize(page, "3XL");

    const main = mainAtc(page);
    const sticky = stickyAtc(page);
    const live = pdpLiveRegion(page);
    const blackCw = page.getByRole("button", { name: "dispatch black", exact: true });

    await expect(main).toHaveText(/add to cart/i, VISIBLE_TEXT);
    await main.click();
    await expect(main).toHaveAttribute("aria-busy", "true");
    await expect(main).not.toContainText(/adding/i, VISIBLE_TEXT);

    await blackCw.click();
    await expect(page.locator(".pdp-colourway-name")).toHaveText("dispatch black");
    await expect(page.locator(".pdp-size[aria-pressed='true']")).toHaveCount(0);
    await expect(
      page.locator(".pdp-size.is-sold-out").filter({ hasText: /^3XL$/ }),
    ).toBeVisible();

    await expect(headerCartButton(page)).toHaveAttribute("aria-label", "Cart (1)", {
      timeout: 5_000,
    });
    await expect(main).toHaveAttribute("aria-disabled", "true");
    await expect(sticky).toHaveAttribute("aria-disabled", "true");

    await programmaticAtcClick(main);
    await programmaticAtcClick(sticky);
    await expect(headerCartButton(page)).toHaveAttribute("aria-label", "Cart (1)");

    const beatSamples = await page.evaluate(async () => {
      const mainEl = document.querySelector("button.pdp-atc");
      const liveEl = document.querySelector('.pdp-panel [aria-live="polite"]');
      const samples: { btn: string; live: string }[] = [];
      for (let i = 0; i < 12; i += 1) {
        samples.push({
          btn: ((mainEl as HTMLElement | null)?.innerText ?? "").replace(/\s+/g, " ").trim(),
          live: (liveEl?.textContent ?? "").trim(),
        });
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      return samples;
    });

    for (const sample of beatSamples) {
      expect(sample, JSON.stringify(beatSamples)).toMatchObject({
        btn: expect.stringMatching(/select a size/i),
      });
      expect(sample.live, JSON.stringify(sample)).not.toMatch(/added/i);
    }

    await headerCartButton(page).click();
    const drawer = page.locator(".cart-drawer__panel");
    await expect(page.locator("#cart-drawer-title")).toContainText("1");
    await expect(drawer.getByText(/dispatch white/i)).toBeVisible();
    await expect(drawer.getByText(/size 3xl/i)).toBeVisible();
    await expect(drawer.getByText(/dispatch black/i)).toHaveCount(0);
  });

  test("size change during adding keeps lock feedback — not idle add to cart", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);
    await selectSizeM(page);

    const main = mainAtc(page);
    const sticky = stickyAtc(page);
    const live = pdpLiveRegion(page);
    await expect(sticky).toBeAttached();

    await main.click();
    await expect(main).toHaveAttribute("aria-busy", "true");
    await expect(live).toContainText(/adding/i);

    await selectSize(page, "L");
    await expect(page.locator(".pdp-size[aria-pressed='true']")).toHaveText("L");

    await expect(main).not.toHaveAttribute("aria-disabled", "true");
    await expect(sticky).not.toHaveAttribute("aria-disabled", "true");
    await expect(main).toHaveAttribute("aria-busy", "true");
    await expect(sticky).toHaveAttribute("aria-busy", "true");
    await expect(main).toContainText(/adding/i, VISIBLE_TEXT);
    await expect(sticky).toContainText(/adding/i, VISIBLE_TEXT);
    await expect(main).not.toContainText(/added/i, VISIBLE_TEXT);
    await expect(sticky).not.toContainText(/added/i, VISIBLE_TEXT);
    await expect(main.locator("[data-atc-check][data-visible='true']")).toHaveCount(0);

    await page.clock.runFor(addingToAddedMs);
    await expect(live).toContainText(/added/i);

    // Accepted add was size M — live announces added; CTAs stay neutral locked, not claiming L.
    await expect(main).not.toHaveAttribute("aria-disabled", "true");
    await expect(sticky).not.toHaveAttribute("aria-disabled", "true");
    await expect(main).toContainText(/adding/i, VISIBLE_TEXT);
    await expect(sticky).toContainText(/adding/i, VISIBLE_TEXT);
    await expect(main).not.toContainText(/added/i, VISIBLE_TEXT);
    await expect(sticky).not.toContainText(/added/i, VISIBLE_TEXT);
    await expect(main).not.toContainText(/^add to cart/i, VISIBLE_TEXT);
    await expect(sticky).not.toContainText(/^add to cart/i, VISIBLE_TEXT);
    await expect(live).toContainText(/added/i);

    await expect(headerCartButton(page)).toHaveAttribute("aria-label", "Cart (1)");
    await headerCartButton(page).click();
    const drawer = page.locator(".cart-drawer__panel");
    await expect(page.locator("#cart-drawer-title")).toContainText("1");
    await expect(drawer.getByText(/dispatch black/i)).toBeVisible();
    await expect(drawer.getByText(/size m/i)).toBeVisible();
    await expect(drawer.getByText(/size l/i)).toHaveCount(0);
    await page.locator(".cart-drawer__close").click();

    await page.clock.runFor(addedHoldMs);
    await expect(main).toHaveText(/add to cart/i, VISIBLE_TEXT);
    await expect(main).not.toHaveAttribute("aria-disabled", "true");
    await expect(sticky).not.toHaveAttribute("aria-disabled", "true");
    await expect(sticky).toHaveText(/add to cart/i, VISIBLE_TEXT);
    await expect(live).toHaveText("");
  });

  test("colourway change during added keeps lock — polite live stays on accepted item", async ({
    page,
  }) => {
    await page.goto(PDP_BLACK, { waitUntil: "domcontentloaded" });
    await waitForChrome(page);
    await waitForPdpAtcReady(page);
    await selectSizeM(page);

    const main = mainAtc(page);
    const sticky = stickyAtc(page);
    const live = pdpLiveRegion(page);
    const whiteCw = page.getByRole("button", {
      name: "dispatch white",
      exact: true,
    });

    await page.clock.install();
    await main.click();
    await page.clock.runFor(addingToAddedMs);
    await expect(main).toContainText(/added/i, VISIBLE_TEXT);
    await expect
      .poll(async () => (await live.innerText()).trim())
      .toBe("added");

    await whiteCw.click();
    await expect(page.locator(".pdp-colourway-name")).toHaveText("dispatch white");
    await expect(page.locator(".pdp-size[aria-pressed='true']")).toHaveText("M");

    await expect(main).not.toHaveAttribute("aria-disabled", "true");
    await expect(sticky).not.toHaveAttribute("aria-disabled", "true");
    await expect(main).not.toHaveText(/add to cart/i, VISIBLE_TEXT);
    await expect(sticky).not.toHaveText(/add to cart/i, VISIBLE_TEXT);
    await expect(live).not.toContainText(/dispatch white/i);

    await expect
      .poll(
        async () => (await live.innerText()).trim(),
        { timeout: 3_000, message: "PDP polite live region should settle on added" },
      )
      .toBe("added");
  });

  test("early size tap before ATC ready applies selection once phase mounts", async ({
    page,
  }) => {
    const main = mainAtc(page);
    const sizeM = page.locator(".pdp-size").filter({ hasText: /^M$/ });

    await page.addInitScript(() => {
      (window as Window & { __swagDelayAtcMs?: number }).__swagDelayAtcMs = 4_000;
    });
    await page.goto(PDP_BLACK, { waitUntil: "commit" });
    await sizeM.waitFor({ state: "attached", timeout: 15_000 });

    await expect
      .poll(async () =>
        page.evaluate(() =>
          (window as Window & { __swagEarlyCaptureInstalled?: boolean })
            .__swagEarlyCaptureInstalled
            ? "yes"
            : "wait",
        ),
      )
      .toBe("yes");

    await expect
      .poll(
        async () => {
          if (!(await main.count())) return "wait";
          const ready = await main.getAttribute("data-atc-ready");
          if (ready === "true") return "late";
          if (ready !== "false") return "wait";
          await page.evaluate(() => {
            const btn = [...document.querySelectorAll("button.pdp-size")].find(
              (node) => node.textContent?.trim() === "M",
            ) as HTMLButtonElement | undefined;
            btn?.click();
          });
          return "clicked";
        },
        {
          timeout: 15_000,
          intervals: [0, 4, 8, 12, 16, 24, 32],
          message: "tap size M while data-atc-ready is still false",
        },
      )
      .toBe("clicked");

    await waitForChrome(page);
    await waitForPdpAtcReady(page);
    await expect(sizeM).toHaveAttribute("aria-pressed", "true", { timeout: 5_000 });
    await expect(main).toHaveAttribute("data-atc-ready", "true");
    await expect(main).not.toHaveAttribute("aria-disabled", "true");
  });
});