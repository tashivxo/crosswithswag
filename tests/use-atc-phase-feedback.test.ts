import { describe, expect, it } from "vitest";
import type { AtcPhase } from "@/lib/v4/cart/atc-phase-controller";

type Identity = { productKey: string; size: string | null };
type Accepted = { productKey: string; size: string };

function sameIdentity(current: Identity, accepted: Accepted | null): boolean {
  return (
    accepted !== null &&
    current.productKey === accepted.productKey &&
    current.size === accepted.size
  );
}

/** Mirrors `useAtcPhase` lock + feedback gating (unit seam under UI bugs). */
function atcFeedbackGate(
  phase: AtcPhase,
  identity: Identity,
  accepted: Accepted | null,
) {
  const isLocked = phase === "adding" || phase === "added";
  const feedbackActive = isLocked && sameIdentity(identity, accepted);
  return { isLocked, feedbackActive };
}

describe("useAtcPhase feedbackActive during lock", () => {
  const accepted: Accepted = {
    productKey: "product-express-dispatch-black",
    size: "M",
  };

  it("stays true while the shopper keeps the accepted size during adding", () => {
    const gate = atcFeedbackGate(
      "adding",
      { productKey: accepted.productKey, size: "M" },
      accepted,
    );
    expect(gate.isLocked).toBe(true);
    expect(gate.feedbackActive).toBe(true);
  });

  it("drops when size changes during adding but the hold remains locked", () => {
    const gate = atcFeedbackGate(
      "adding",
      { productKey: accepted.productKey, size: "L" },
      accepted,
    );
    expect(gate.isLocked).toBe(true);
    expect(gate.feedbackActive).toBe(false);
  });

  it("drops when colourway changes during added but size is unchanged", () => {
    const gate = atcFeedbackGate(
      "added",
      { productKey: "product-express-dispatch-white", size: "M" },
      accepted,
    );
    expect(gate.isLocked).toBe(true);
    expect(gate.feedbackActive).toBe(false);
  });
});