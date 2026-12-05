import { describe, expect, it } from "vitest";
import { pdpChapterReactKey } from "@/lib/v4/pdp-switch";

describe("pdpChapterReactKey (PDP chapter remount boundary)", () => {
  it("reuses one key across colourways of the same shirt so ATC phase survives colourway URL sync", () => {
    const black = "product-express-dispatch-black";
    const white = "product-express-dispatch-white";
    expect(pdpChapterReactKey(black)).toBe(pdpChapterReactKey(white));
  });

  it("changes key when navigating to a different shirt", () => {
    const dispatch = "product-express-dispatch-black";
    const halo = "product-halo-orbit-pink";
    expect(pdpChapterReactKey(dispatch)).not.toBe(pdpChapterReactKey(halo));
  });
});