import { describe, expect, it } from "vitest";
import {
  headerCartCountDom,
  headerCartRollShouldClearOnReduce,
} from "@/lib/v4/cart/header-cart-count-display";

describe("headerCartCountDom", () => {
  const roll = { revision: 1, from: 0, to: 1, delayMs: 180 };

  it("never renders roll layers when reduced motion is enabled", () => {
    expect(
      headerCartCountDom({
        reduceMotion: true,
        count: 1,
        settledCount: 0,
        roll,
      }),
    ).toEqual({ roll: null, settledDigit: 1 });
  });

  it("keeps the in-flight roll while motion is allowed", () => {
    expect(
      headerCartCountDom({
        reduceMotion: false,
        count: 1,
        settledCount: 0,
        roll,
      }),
    ).toEqual({ roll, settledDigit: 0 });
  });
});

describe("headerCartRollShouldClearOnReduce", () => {
  it("clears an active roll when reduced motion turns on", () => {
    expect(
      headerCartRollShouldClearOnReduce({
        reduceMotion: true,
        roll: { from: 0, to: 1 },
      }),
    ).toBe(true);
  });
});