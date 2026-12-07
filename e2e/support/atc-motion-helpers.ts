import { expect, type Locator, type Page } from "@playwright/test";

export const PDP_BLACK = "/current?product=product-express-dispatch-black";

/** Matches `ATC_PHASE_TIMING.textSwapMs + addingDwellMs` on the header badge. */
export const HEADER_CART_ADDING_BEAT_MS = 180;
/** Incoming roll duration in `globals.css` (`--header-cart-count-dur`). */
export const HEADER_CART_ROLL_MS = 200;
/** First digit roll: adding beat (180ms) + roll (200ms) + WebKit slack. */
export const HEADER_CART_FIRST_ROLL_ONSET_MS = 1_500;
/** Second onset after another full adding beat + roll. */
export const HEADER_CART_SECOND_ROLL_ONSET_MS =
  HEADER_CART_FIRST_ROLL_ONSET_MS + HEADER_CART_ROLL_MS + 200;

const REDUCE_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Playwright `emulateMedia` may skip `matchMedia` "change"; flush React subscribers. */
export async function emulateReducedMotion(
  page: Page,
  reduced: "reduce" | "no-preference",
) {
  await page.emulateMedia({ reducedMotion: reduced });
  await page.evaluate((query) => {
    window.matchMedia(query).dispatchEvent(new Event("change"));
  }, REDUCE_MOTION_QUERY);
}

/** Matches `globals.css`: mobile `.site-header__cart` vs desktop `nav.site-nav` cart link. */
const HEADER_CART_SELECTOR =
  "button.burger.site-header__cart, nav.site-nav button.site-nav__link[aria-label^='Cart']";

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

/** PDP / shop ATC handlers mount in `useLayoutEffect`; wait before real clicks. */
export async function waitForPdpAtcReady(
  page: Page,
  which: "main" | "sticky" = "main",
) {
  const sel =
    which === "main" ? "button.pdp-atc" : "button.pdp-sticky__atc";
  await expect(page.locator(sel).first()).toHaveAttribute("data-atc-ready", "true", {
    timeout: 15_000,
  });
}

export async function waitForLandAtcReady(atc: Locator) {
  await expect(atc).toHaveAttribute("data-atc-ready", "true", { timeout: 15_000 });
}

export async function selectPdpSize(page: Page, size: string) {
  const sizeBtn = page.locator(".pdp-size").filter({
    hasText: new RegExp(`^${size}$`),
  });
  await sizeBtn.click();
  await expect(sizeBtn).toHaveAttribute("aria-pressed", "true");
  await waitForPdpAtcReady(page);
}

export async function clickPdpAtc(
  page: Page,
  options?: { sticky?: boolean },
) {
  const btn = options?.sticky
    ? page.locator("button.pdp-sticky__atc")
    : page.locator("button.pdp-atc").first();
  await expect(btn).toHaveAttribute("data-atc-ready", "true");
  await btn.click();
}

export async function selectLandSizeAndReady(
  card: Locator,
  size: string,
) {
  const sizeBtn = card.locator("button.land-size").filter({
    hasText: new RegExp(`^${size}$`),
  });
  await sizeBtn.click();
  await expect(sizeBtn).toHaveAttribute("aria-pressed", "true");
  const atc = card.locator("button.land-atc");
  await waitForLandAtcReady(atc);
}

export async function clickLandAtc(card: Locator) {
  const atc = card.locator("button.land-atc");
  await waitForLandAtcReady(atc);
  await atc.click();
}

/**
 * The header mounts two cart triggers; CSS hides one per breakpoint (<900px mobile
 * chrome, ≥900px inline nav). Never use `.first()` on the union — pick the visible one.
 */
export function headerCartButton(page: Page): Locator {
  return page.locator(HEADER_CART_SELECTOR).filter({ visible: true });
}

export function headerCartCountBadge(page: Page): Locator {
  return headerCartButton(page).locator("> .site-header__cart-control > .site-header__cart-count");
}

export type HeaderCartVisual = {
  text: string;
  ticking: string | null;
  outgoing: string | null;
  incoming: string | null;
};

export async function readHeaderCartVisual(page: Page): Promise<HeaderCartVisual> {
  const count = headerCartCountBadge(page);
  return count.evaluate((el) => ({
    text: ("innerText" in el ? el.innerText : el.textContent ?? "").trim(),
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
  return headerCartButton(page).getAttribute("aria-label");
}

export function isTickerActive(visual: HeaderCartVisual) {
  if (visual.ticking === "true") return true;
  return visual.outgoing !== null && visual.incoming !== null;
}

const ROLL_PROBE_KEY = "__swagHeaderCartRollProbe";

function installRollProbe(key: string) {
  const win = window as unknown as Record<string, unknown>;
  if (win[`${key}:installed`]) return;
  win[`${key}:installed`] = true;
  win[key] = {
    animationStarts: 0,
    lastName: null as string | null,
    startsAt: [] as number[],
  };
  const onStart = (event: Event) => {
    const target = event.target as HTMLElement | null;
    if (target?.dataset?.cartCountRole !== "incoming") return;
    const probe = win[key] as {
      animationStarts: number;
      lastName: string | null;
      startsAt: number[];
    };
    probe.animationStarts += 1;
    probe.lastName = (event as AnimationEvent).animationName;
    probe.startsAt.push(performance.now());
  };
  document.addEventListener("animationstart", onStart, true);
}

export async function armIncomingRollProbe(page: Page) {
  await page.addInitScript(installRollProbe, ROLL_PROBE_KEY);
  await page.evaluate(installRollProbe, ROLL_PROBE_KEY);
}

export async function readIncomingRollProbe(page: Page) {
  return page.evaluate((key) => {
    const probe = (window as unknown as Record<
      string,
      { animationStarts: number; lastName: string | null; startsAt: number[] }
    >)[key];
    return probe ?? { animationStarts: 0, lastName: null, startsAt: [] };
  }, ROLL_PROBE_KEY);
}

export async function incomingRollWaapiOnset(page: Page) {
  const timing = await readIncomingAnimTiming(page);
  const hasIn = timing.names.some((n) => n.includes("header-cart-count-in"));
  if (!hasIn) return false;
  const waa = await readIncomingRollWaaPI(page);
  return (
    timing.running ||
    timing.currentTimes.some((t) => t > 0) ||
    waa.pending ||
    (waa.hasAnim && waa.currentTimeMs > 0)
  );
}

async function secondRollRestartSatisfied(page: Page) {
  const probe = await readIncomingRollProbe(page);
  if (probe.animationStarts >= 2) return true;
  const visual = await readHeaderCartVisual(page);
  const waa = await readIncomingRollWaaPI(page);
  if (visual.incoming !== "2") return false;
  if (!waa.hasAnim || !waa.animationName?.includes("header-cart-count-in")) {
    return false;
  }
  return isIncomingBeforeRollOnset(waa) || waa.pending;
}

async function rollOnsetCountMet(page: Page, count: number) {
  const probe = await readIncomingRollProbe(page);
  if (probe.animationStarts >= count) return true;
  if (count === 1) return incomingRollWaapiOnset(page);
  if (count >= 2) return secondRollRestartSatisfied(page);
  return false;
}

export async function waitForIncomingRollOnsetCount(page: Page, count: number) {
  const timeout =
    count <= 1 ? HEADER_CART_FIRST_ROLL_ONSET_MS : HEADER_CART_SECOND_ROLL_ONSET_MS;
  await expect
    .poll(async () => rollOnsetCountMet(page, count), {
      timeout,
      message:
        count === 1
          ? "first header-cart-count-in onset (animationstart or WAAPI)"
          : "second accepted add should restart the incoming roll",
    })
    .toBe(true);
}

export type IncomingRollWaaPI = {
  hasAnim: boolean;
  playState: AnimationPlayState | null;
  /** WAAPI `Animation.pending` — waiting on delay, not a playState value. */
  pending: boolean;
  delayMs: number;
  cssDelayMs: number;
  currentTimeMs: number;
  animationName: string | null;
};

export async function readIncomingRollWaaPI(page: Page): Promise<IncomingRollWaaPI> {
  return headerCartCountBadge(page).evaluate((badge) => {
    const incoming = badge.querySelector(
      '[data-cart-count-role="incoming"]',
    ) as HTMLElement | null;
    const cssDelayMs = Number.parseFloat(
      getComputedStyle(badge).getPropertyValue("--header-cart-count-delay").trim(),
    );
    if (!incoming) {
      return {
        hasAnim: false,
        playState: null,
        pending: false,
        delayMs: 0,
        cssDelayMs: Number.isFinite(cssDelayMs) ? cssDelayMs : 0,
        currentTimeMs: 0,
        animationName: null,
      };
    }
    const anims = incoming.getAnimations();
    const roll =
      anims.find((a) =>
        ((a as CSSAnimation).animationName ?? "").includes("header-cart-count-in"),
      ) ?? anims[0];
    if (!roll) {
      return {
        hasAnim: false,
        playState: null,
        pending: false,
        delayMs: 0,
        cssDelayMs: Number.isFinite(cssDelayMs) ? cssDelayMs : 0,
        currentTimeMs: 0,
        animationName: null,
      };
    }
    const timing = roll.effect?.getTiming?.() ?? {};
    const delayMs = Number(timing.delay ?? 0);
    return {
      hasAnim: true,
      playState: roll.playState,
      pending: roll.pending,
      delayMs,
      cssDelayMs: Number.isFinite(cssDelayMs) ? cssDelayMs : delayMs,
      currentTimeMs: Number(roll.currentTime),
      animationName: (roll as CSSAnimation).animationName ?? null,
    };
  });
}

/** Roll timeline still before first keyframe — WAAPI `currentTime` is pre-onset while `< delay`. */
export function isIncomingBeforeRollOnset(waa: IncomingRollWaaPI) {
  if (!waa.hasAnim) return false;
  const delayMs = Math.max(waa.delayMs, waa.cssDelayMs);
  return waa.pending || waa.currentTimeMs < delayMs - 1;
}

export function expectIncomingRollDelayConfigured(waa: IncomingRollWaaPI) {
  const delayMs = Math.max(waa.delayMs, waa.cssDelayMs);
  expect(delayMs).toBeGreaterThanOrEqual(HEADER_CART_ADDING_BEAT_MS - 30);
}

export async function readIncomingAnimTiming(page: Page) {
  return headerCartCountBadge(page).evaluate((badge) => {
    const incoming = badge.querySelector(
      '[data-cart-count-role="incoming"]',
    ) as HTMLElement | null;
    const outgoing = badge.querySelector(
      '[data-cart-count-role="outgoing"]',
    ) as HTMLElement | null;
    const anims = incoming?.getAnimations() ?? [];
    return {
      running: anims.some((a) => a.pending || a.playState === "running"),
      currentTimes: anims.map((a) => Number(a.currentTime)),
      names: anims.map((a) => (a as CSSAnimation).animationName ?? ""),
      widths: {
        incoming: incoming?.getBoundingClientRect().width ?? 0,
        outgoing: outgoing?.getBoundingClientRect().width ?? 0,
        badge: badge.getBoundingClientRect().width,
      },
    };
  });
}

export async function readCartIconTranslateY(page: Page) {
  return headerCartButton(page).evaluate((btn) => {
    const svg = btn.querySelector(".site-header__cart-icon svg");
    if (!svg) return 0;
    const matrix = new DOMMatrixReadOnly(getComputedStyle(svg).transform);
    return matrix.m42;
  });
}

export async function readCartIconBounce(page: Page) {
  return headerCartButton(page).evaluate((btn) => {
    const root = btn.querySelector(".site-header__cart-icon");
    const nodes = root
      ? [root, ...Array.from(root.querySelectorAll<SVGElement>("svg, div"))]
      : [];
    const anims = nodes.flatMap((el) => el.getAnimations());
    return {
      running: anims.some((a) => a.pending || a.playState === "running"),
      count: anims.length,
      currentTimes: anims.map((a) => Number(a.currentTime)),
    };
  });
}

/** Requires CSS `header-cart-count-in` to run — not the ticking marker alone. */
export async function expectIncomingRollAnimationStarted(page: Page) {
  await waitForIncomingRollOnsetCount(page, 1);

  const probe = await readIncomingRollProbe(page);
  if (probe.animationStarts > 0) {
    expect(probe.lastName).toMatch(/header-cart-count-in/);
    return;
  }

  expect(await incomingRollWaapiOnset(page)).toBe(true);
}

/** After an addLine: aria updates immediately; roll starts after the adding beat. */
export async function expectHeaderCountRollAfterAdd(
  page: Page,
  opts: { from: string; to: string },
) {
  const cart = headerCartButton(page);
  await expect(cart).toHaveAttribute("aria-label", `Cart (${opts.to})`);

  await expect
    .poll(
      async () => {
        const visual = await readHeaderCartVisual(page);
        return isTickerActive(visual) || rollOnsetCountMet(page, 1);
      },
      {
        timeout: HEADER_CART_FIRST_ROLL_ONSET_MS,
        message:
          "header count ticker or header-cart-count-in onset after adding beat",
      },
    )
    .toBe(true);

  await expectIncomingRollAnimationStarted(page);

  await expect
    .poll(
      async () => {
        const visual = await readHeaderCartVisual(page);
        return visual.text === opts.to && !isTickerActive(visual);
      },
      { timeout: HEADER_CART_SECOND_ROLL_ONSET_MS, message: "header count should settle on the new total" },
    )
    .toBe(true);
}

export async function expectNoHeaderCountTicker(page: Page) {
  const visual = await readHeaderCartVisual(page);
  expect(isTickerActive(visual)).toBe(false);
  expect(visual.ticking).not.toBe("true");
}