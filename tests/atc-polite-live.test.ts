import { describe, expect, it, vi } from "vitest";
import { atcPoliteLiveAnnouncement } from "@/lib/v4/cart/atc-polite-live";
import { productPage } from "@/lib/copy";
import { ATC_PHASE_TIMING } from "@/lib/v4/cart/atc-phase-controller";
import {
  advanceAtcPhaseSessionClock,
  bindAtcPhaseSession,
  releaseAtcPhaseSession,
} from "@/lib/v4/cart/atc-phase-session";

describe("atcPoliteLiveAnnouncement", () => {
  const labels = { adding: productPage.adding, added: productPage.added };

  it("announces added while locked in added phase even when feedback is inactive (colourway changed)", () => {
    const text = atcPoliteLiveAnnouncement({
      phase: "added",
      isLocked: true,
      canAdd: true,
      ...labels,
    });
    expect(text).toBe(productPage.added);
  });

  it("announces adding during the adding phase lock", () => {
    expect(
      atcPoliteLiveAnnouncement({
        phase: "adding",
        isLocked: true,
        canAdd: true,
        ...labels,
      }),
    ).toBe(productPage.adding);
  });

  it("is silent when the lock has cleared", () => {
    expect(
      atcPoliteLiveAnnouncement({
        phase: "idle",
        isLocked: false,
        canAdd: true,
        ...labels,
      }),
    ).toBe("");
  });
});

describe("atc phase session (survives colourway remount)", () => {
  it("keeps added phase and live copy when the panel rebinds during colourway change", () => {
    const onAdd = vi.fn();
    const key = "family:dispatch";

    const first = bindAtcPhaseSession(key, onAdd);
    first.controller.activate();
    advanceAtcPhaseSessionClock(
      first,
      ATC_PHASE_TIMING.textSwapMs + ATC_PHASE_TIMING.addingDwellMs,
    );
    expect(first.controller.phase).toBe("added");

    releaseAtcPhaseSession(first);

    const rebound = bindAtcPhaseSession(key, onAdd);
    expect(rebound.controller).toBe(first.controller);
    expect(rebound.controller.phase).toBe("added");

    const live = atcPoliteLiveAnnouncement({
      phase: rebound.controller.phase,
      isLocked: rebound.controller.isLocked,
      canAdd: true,
      adding: productPage.adding,
      added: productPage.added,
    });
    expect(live).toBe(productPage.added);

    releaseAtcPhaseSession(rebound);
    advanceAtcPhaseSessionClock(
      rebound,
      ATC_PHASE_TIMING.addedHoldMs,
    );
    releaseAtcPhaseSession(bindAtcPhaseSession(key, onAdd));
  });
});