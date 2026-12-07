import { describe, expect, it } from "vitest";
import {
  headerCartRollFrom,
  type HeaderCartRollSnapshot,
} from "@/lib/v4/cart/header-cart-count-roll";

describe("headerCartRollFrom", () => {
  it("uses settledCount for the first addLine roll", () => {
    expect(headerCartRollFrom({ settledCount: 0, count: 1, activeRoll: null })).toBe(0);
  });

  it("steps from the in-flight roll target when a second addLine lands mid-roll", () => {
    const activeRoll: HeaderCartRollSnapshot = { from: 0, to: 1 };
    expect(
      headerCartRollFrom({ settledCount: 0, count: 2, activeRoll }),
    ).toBe(1);
  });

  it("uses settledCount when the active roll already matches the canonical count", () => {
    const activeRoll: HeaderCartRollSnapshot = { from: 0, to: 1 };
    expect(
      headerCartRollFrom({ settledCount: 0, count: 1, activeRoll }),
    ).toBe(0);
  });

  it("uses settledCount after the badge has settled between adds", () => {
    expect(headerCartRollFrom({ settledCount: 1, count: 2, activeRoll: null })).toBe(
      1,
    );
  });
});