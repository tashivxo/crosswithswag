import { describe, expect, it } from "vitest";
import {
  atcHoverPrompt,
  atcIdleLabel,
  atcVisibleLabel,
} from "@/lib/v4/cart/atc-button-feedback";
import { productPage } from "@/lib/copy";

describe("atcIdleLabel", () => {
  it("returns addToCart when not sold out", () => {
    expect(
      atcIdleLabel({
        soldOut: false,
        soldOutLabel: "sold out in M",
        addToCart: productPage.addToCart,
      }),
    ).toBe("add to cart →");
  });

  it("returns soldOutLabel when sold out", () => {
    expect(
      atcIdleLabel({
        soldOut: true,
        soldOutLabel: "sold out in L",
        addToCart: productPage.addToCart,
      }),
    ).toBe("sold out in L");
  });
});

describe("atcHoverPrompt", () => {
  it("returns selectSize when needsSize is true", () => {
    expect(
      atcHoverPrompt({
        needsSize: true,
        selectSize: productPage.selectSize,
      }),
    ).toBe("select a size");
  });

  it("returns undefined when a size is selected", () => {
    expect(
      atcHoverPrompt({
        needsSize: false,
        selectSize: productPage.selectSize,
      }),
    ).toBeUndefined();
  });
});

describe("atcVisibleLabel (unchanged idle during success window)", () => {
  const adding = productPage.adding;
  const idleLabel = productPage.addToCart;

  it("keeps the idle label during adding phase when feedback is active", () => {
    expect(
      atcVisibleLabel({
        feedbackActive: true,
        phase: "adding",
        showLockPhase: true,
        idleLabel,
        adding,
      }),
    ).toBe("add to cart →");
  });

  it("keeps the idle label during added phase when feedback is active", () => {
    expect(
      atcVisibleLabel({
        feedbackActive: true,
        phase: "added",
        showLockPhase: true,
        idleLabel,
        adding,
      }),
    ).toBe("add to cart →");
  });

  it("shows adding when locked without success feedback", () => {
    expect(
      atcVisibleLabel({
        feedbackActive: false,
        phase: "adding",
        showLockPhase: true,
        idleLabel,
        adding,
      }),
    ).toBe("adding…");
  });
});