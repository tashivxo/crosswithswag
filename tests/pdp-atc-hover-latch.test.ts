import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ATC_PHASE_TIMING } from "@/lib/v4/cart/atc-phase-controller";
import {
  atcAriaDisabled,
  atcCheckVisible,
  atcVisibleLabel,
} from "@/lib/v4/cart/atc-button-feedback";

const keyed = readFileSync(
  join(process.cwd(), "components/v4/chapters/ProductChapterKeyed.tsx"),
  "utf8",
);

const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");
const panel = readFileSync(
  join(process.cwd(), "components/v4/chapters/ProductChapter.tsx"),
  "utf8",
);
const check = readFileSync(
  join(process.cwd(), "components/v4/cart/AtcSuccessCheck.tsx"),
  "utf8",
);

const repoPath = (...segments: string[]) => join(process.cwd(), ...segments);

describe("PDP ATC hover latch and check", () => {
  it("times the adding window to the 180ms check draw", () => {
    expect(ATC_PHASE_TIMING.textSwapMs).toBe(180);
    expect(ATC_PHASE_TIMING.addingDwellMs).toBe(0);
    expect(ATC_PHASE_TIMING.addedHoldMs).toBe(900);
  });

  it("adds ATC motion tokens without changing the global 0.7s wipe", () => {
    expect(css).toMatch(/--cta-wipe-dur:\s*0\.7s/);
    expect(css).toMatch(/--ease-out:\s*cubic-bezier\(0\.23,\s*1,\s*0\.32,\s*1\)/);
    expect(css).toMatch(/--atc-press-in-dur:\s*160ms/);
    expect(css).toMatch(/--atc-press-out-dur:\s*100ms/);
    expect(css).toMatch(/--atc-fill-exit-dur:\s*200ms/);
    expect(css).toMatch(/--atc-check-path-dur:\s*260ms/);
    expect(css).toMatch(/--atc-check-size:\s*16px/);
    expect(css).toMatch(/--atc-morph-in-dur:\s*240ms/);
    expect(css).toMatch(/--atc-morph-out-dur:\s*160ms/);
    expect(css).toMatch(/--atc-morph-stagger:\s*40ms/);

    const morphInMs = Number(
      css.match(/--atc-morph-in-dur:\s*(\d+)ms/)?.[1] ?? NaN,
    );
    const morphOutMs = Number(
      css.match(/--atc-morph-out-dur:\s*(\d+)ms/)?.[1] ?? NaN,
    );
    expect(morphOutMs).toBeLessThan(morphInMs);
  });

  it("latches the clay fill on aria-busy unless the control is aria-disabled", () => {
    expect(css).toMatch(
      /\.btn\[aria-busy="true"\]:not\(\[aria-disabled="true"\]\)\s*\{/,
    );
    expect(css).toMatch(
      /\.btn\[aria-busy="true"\]:not\(\[aria-disabled="true"\]\)::before\s*\{[\s\S]*?transform:\s*scaleX\(1\)/,
    );
  });

  it("presses the PDP ATC to 0.97 with asymmetric in/out", () => {
    expect(css).toMatch(/\.pdp-atc:active[^{]*\{[\s\S]*?scale\(0\.97\)/);
    expect(css).toMatch(
      /\.pdp-atc,\s*\.pdp-sticky__atc\s*\{[\s\S]*?transform var\(--atc-press-out-dur\) var\(--ease-out\)/,
    );
  });

  it("does not override PDP hover to clay-on-clay", () => {
    expect(css).not.toMatch(
      /\.btn\.pdp-atc:hover,\s*\.pdp-sticky \.btn:hover\s*\{[\s\S]*?color:\s*var\(--clay\)/,
    );
  });

  it("keeps aria-disabled for needs-size only — not the busy lock", () => {
    expect(atcAriaDisabled({ needsSize: true, isLocked: false })).toBe(true);
    expect(atcAriaDisabled({ needsSize: true, isLocked: true })).toBe(true);
    expect(atcAriaDisabled({ needsSize: false, isLocked: true })).toBe(false);
    expect(atcAriaDisabled({ needsSize: false, isLocked: false })).toBe(false);
    expect(panel).not.toMatch(/aria-disabled=\{atcUnavailable/);
    expect(panel).toMatch(/aria-disabled=\{needsSize \|\| undefined\}/);
  });

  it("keeps the hidden idle layer on its idle label for the whole success window", () => {
    expect(
      atcVisibleLabel({
        feedbackActive: true,
        phase: "adding",
        showLockPhase: true,
        idleLabel: "add to cart →",
        adding: "adding…",
      }),
    ).toBe("add to cart →");
    expect(
      atcVisibleLabel({
        feedbackActive: true,
        phase: "added",
        showLockPhase: true,
        idleLabel: "add to cart →",
        adding: "adding…",
      }),
    ).toBe("add to cart →");
    expect(
      atcVisibleLabel({
        feedbackActive: false,
        phase: "adding",
        showLockPhase: true,
        idleLabel: "add to cart →",
        adding: "adding…",
      }),
    ).toBe("adding…");
  });

  it("shows the check only for the accepted identity during adding and added", () => {
    expect(atcCheckVisible({ feedbackActive: true, phase: "adding" })).toBe(true);
    expect(atcCheckVisible({ feedbackActive: true, phase: "added" })).toBe(true);
    expect(atcCheckVisible({ feedbackActive: false, phase: "adding" })).toBe(
      false,
    );
    expect(atcCheckVisible({ feedbackActive: true, phase: "idle" })).toBe(false);
  });

  it("keeps AtcSuccessCheck path-only — no layout or scale toggles", () => {
    const checkCssPath = repoPath(
      "components",
      "v4",
      "cart",
      "AtcSuccessCheck.module.css",
    );
    expect(
      existsSync(checkCssPath),
      `missing ${checkCssPath} (AtcSuccessCheck styles)`,
    ).toBe(true);
    const checkCss = readFileSync(checkCssPath, "utf8");
    expect(checkCss).not.toMatch(/\bwidth:\s*0\b/);
    expect(checkCss).not.toMatch(/margin-inline-end/);
    expect(checkCss).not.toMatch(/scale\(/);
  });

  it("styles AtcButtonContent morph layers without will-change", () => {
    const contentCssPath = repoPath(
      "components",
      "v4",
      "cart",
      "AtcButtonContent.module.css",
    );
    expect(
      existsSync(contentCssPath),
      `missing ${contentCssPath} (AtcButtonContent styles)`,
    ).toBe(true);
    const contentCss = readFileSync(contentCssPath, "utf8");
    expect(contentCss).toMatch(/translate/);
    expect(contentCss).toMatch(/var\(--atc-morph-in-dur\)/);
    expect(contentCss).toMatch(/var\(--atc-morph-out-dur\)/);
    expect(contentCss).not.toMatch(/will-change/);
    expect(contentCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*opacity[\s\S]*transition/,
    );
  });

  it("wires AtcButtonContent into the PDP main and sticky buttons", () => {
    const contentTsxPath = repoPath(
      "components",
      "v4",
      "cart",
      "AtcButtonContent.tsx",
    );
    expect(
      existsSync(contentTsxPath),
      `missing ${contentTsxPath} (AtcButtonContent component)`,
    ).toBe(true);
    const contentTsx = readFileSync(contentTsxPath, "utf8");

    const atcButtonContentOpens = panel.match(/<AtcButtonContent\b/g) ?? [];
    expect(atcButtonContentOpens).toHaveLength(2);
    expect(panel).not.toMatch(/<AtcSuccessCheck /);

    expect(contentTsx).toMatch(/AtcSuccessCheck/);
    expect(contentTsx).toMatch(/data-atc-success-layer/);
    expect(contentTsx).toMatch(/data-atc-idle-layer/);
    expect(check).toMatch(/data-atc-check/);
  });

  it("drives the PDP polite live region from locked phase via atcPoliteLiveAnnouncement", () => {
    expect(panel).toMatch(/atcPoliteLiveAnnouncement\(/);
    expect(panel).not.toMatch(/liveAnnouncement = showLockPhase \? lockPhaseLabel/);
  });

  it("keys ProductChapter by shirt so colourway URL sync does not remount ATC state", () => {
    expect(keyed).toMatch(/pdpChapterReactKey/);
    expect(keyed).not.toMatch(/key=\{urlSlug\}/);
  });
});