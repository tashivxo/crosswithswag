import { afterEach, describe, expect, it, vi } from "vitest";
import { atcReadyDelayMsFromSearch } from "@/lib/v4/cart/atc-ready-delay";

describe("atcReadyDelayMsFromSearch", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is a no-op when NEXT_PUBLIC_E2E is unset", () => {
    vi.stubEnv("NEXT_PUBLIC_E2E", "");
    expect(
      atcReadyDelayMsFromSearch("/current", "?delayAtc=400", 5_000),
    ).toBe(0);
  });

  it("reads delayAtc only on /current when e2e build", () => {
    vi.stubEnv("NEXT_PUBLIC_E2E", "1");
    expect(
      atcReadyDelayMsFromSearch("/current", "?product=x&delayAtc=400", 0),
    ).toBe(400);
    expect(atcReadyDelayMsFromSearch("/", "?delayAtc=400", 0)).toBe(0);
    expect(atcReadyDelayMsFromSearch("/current", "?delayAtc=bad", 0)).toBe(0);
    expect(atcReadyDelayMsFromSearch("/current", "", 3_000)).toBe(3_000);
  });
});