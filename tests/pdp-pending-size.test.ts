import { describe, expect, it } from "vitest";
import {
  enqueuePdpSizeTap,
  takePendingPdpSizeWhenReady,
} from "@/lib/v4/pdp-pending-size";

describe("enqueuePdpSizeTap", () => {
  it("queues a size when ATC is not ready", () => {
    expect(
      enqueuePdpSizeTap({ atcReady: false, pending: null, size: "M" }),
    ).toEqual({ queued: true, nextPending: "M" });
  });

  it("does not queue when ATC is already ready", () => {
    expect(
      enqueuePdpSizeTap({ atcReady: false, pending: "L", size: "M" }),
    ).toEqual({ queued: true, nextPending: "M" });
    expect(
      enqueuePdpSizeTap({ atcReady: true, pending: null, size: "M" }),
    ).toEqual({ queued: false, nextPending: null });
  });
});

describe("takePendingPdpSizeWhenReady", () => {
  it("applies the queued size once ATC mounts", () => {
    expect(
      takePendingPdpSizeWhenReady({ atcReady: true, pending: "M" }),
    ).toEqual({ apply: "M", nextPending: null });
  });

  it("waits while ATC is still mounting", () => {
    expect(
      takePendingPdpSizeWhenReady({ atcReady: false, pending: "M" }),
    ).toEqual({ apply: null, nextPending: "M" });
  });
});