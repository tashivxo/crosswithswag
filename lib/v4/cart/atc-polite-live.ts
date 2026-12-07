import type { AtcPhase } from "@/lib/v4/cart/atc-phase-controller";

/**
 * Polite live-region copy for PDP add-to-cart. Driven only by the locked phase
 * (same source as aria-busy / phase lock), not feedbackActive or mount generation.
 */
export function atcPoliteLiveAnnouncement({
  phase,
  isLocked,
  canAdd,
  adding,
  added,
}: {
  phase: AtcPhase;
  isLocked: boolean;
  canAdd: boolean;
  adding: string;
  added: string;
}): string {
  if (!isLocked || !canAdd) return "";
  return phase === "adding" ? adding : added;
}