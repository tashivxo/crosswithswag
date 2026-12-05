import { describe, expect, it } from "vitest";
import { atcReadyDelayMsFromLocation } from "@/lib/v4/cart/atc-ready-delay";

describe("atcReadyDelayMsFromLocation", () => {
  it("reads delayAtc only on /current", () => {
    const original = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...original,
        pathname: "/current",
        search: "?product=x&delayAtc=400",
      },
    });
    expect(atcReadyDelayMsFromLocation()).toBe(400);
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...original, pathname: "/", search: "?delayAtc=400" },
    });
    expect(atcReadyDelayMsFromLocation()).toBe(0);
    Object.defineProperty(window, "location", {
      configurable: true,
      value: original,
    });
  });
});