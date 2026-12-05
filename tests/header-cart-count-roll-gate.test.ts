import { describe, expect, it } from "vitest";
import { shouldRollHeaderCartCount } from "@/lib/v4/cart/header-cart-count-roll";

/**
 * Single seam: whether the header badge may animate a digit roll.
 * Provider count + aria-label stay canonical in the browser; this gate only
 * decides presentation cause (addLine vs drawer qty / initial paint).
 */
describe("shouldRollHeaderCartCount", () => {
  it("rolls only after an addLine commit, never on qty edits or first paint", () => {
    expect(shouldRollHeaderCartCount("add-line")).toBe(true);
    expect(shouldRollHeaderCartCount("set-quantity")).toBe(false);
    expect(shouldRollHeaderCartCount("remove-line")).toBe(false);
    expect(shouldRollHeaderCartCount("initial")).toBe(false);
  });
});