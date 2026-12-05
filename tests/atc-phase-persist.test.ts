import { afterEach, describe, expect, it, vi } from "vitest";
import { atcPoliteLiveAnnouncement } from "@/lib/v4/cart/atc-polite-live";
import { ATC_PHASE_TIMING } from "@/lib/v4/cart/atc-phase-controller";
import { productPage } from "@/lib/copy";
import {
  clearPersistedAtcPhasesForTests,
  leasePersistedAtcPhase,
  releasePersistedAtcPhase,
} from "@/lib/v4/cart/atc-phase-persist";

describe("persisted ATC phase (PDP shirt scope)", () => {
  afterEach(() => {
    clearPersistedAtcPhasesForTests();
  });

  it("keeps the added phase across unmount/remount while the hold is active", () => {
    vi.useFakeTimers();
    const onAdd = vi.fn();
    const key = "standard:express dispatch";

    const first = leasePersistedAtcPhase(key, onAdd);
    first.controller.activate();
    vi.advanceTimersByTime(
      ATC_PHASE_TIMING.textSwapMs + ATC_PHASE_TIMING.addingDwellMs,
    );
    expect(first.controller.phase).toBe("added");

    releasePersistedAtcPhase(first);

    const second = leasePersistedAtcPhase(key, onAdd);
    expect(second.controller).toBe(first.controller);
    expect(second.controller.phase).toBe("added");
    expect(
      atcPoliteLiveAnnouncement({
        phase: second.controller.phase,
        isLocked: second.controller.isLocked,
        canAdd: true,
        adding: productPage.adding,
        added: productPage.added,
      }),
    ).toBe(productPage.added);

    releasePersistedAtcPhase(second);
    vi.advanceTimersByTime(ATC_PHASE_TIMING.addedHoldMs);
    expect(second.controller.phase).toBe("idle");
    releasePersistedAtcPhase(leasePersistedAtcPhase(key, onAdd));
    vi.useRealTimers();
  });
});