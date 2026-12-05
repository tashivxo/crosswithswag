import { describe, expect, it } from "vitest";
import { pdpSizeAtcGated } from "@/lib/v4/pdp-size-atc-gate";

describe("pdpSizeAtcGated", () => {
  it("gates selectable in-stock sizes until ATC is ready", () => {
    expect(pdpSizeAtcGated(false, true, false)).toBe(true);
    expect(pdpSizeAtcGated(true, true, false)).toBe(false);
  });

  it("never gates sold out or non-selectable sizes", () => {
    expect(pdpSizeAtcGated(false, false, false)).toBe(false);
    expect(pdpSizeAtcGated(false, true, true)).toBe(false);
  });
});