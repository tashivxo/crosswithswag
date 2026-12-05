import type { AtcPhase } from "@/lib/v4/cart/atc-phase-controller";

export function atcAriaDisabled({
  needsSize,
}: {
  needsSize: boolean;
  isLocked?: boolean;
}): boolean {
  return needsSize;
}

export function atcCheckVisible({
  feedbackActive,
  phase,
}: {
  feedbackActive: boolean;
  phase: AtcPhase;
}): boolean {
  return feedbackActive && (phase === "adding" || phase === "added");
}

export function atcIdleLabel({
  soldOut,
  soldOutLabel,
  addToCart,
}: {
  soldOut: boolean;
  soldOutLabel: string;
  addToCart: string;
}): string {
  return soldOut ? soldOutLabel : addToCart;
}

export function atcHoverPrompt({
  needsSize,
  selectSize,
}: {
  needsSize: boolean;
  selectSize: string;
}): string | undefined {
  return needsSize ? selectSize : undefined;
}

export function atcVisibleLabel({
  feedbackActive,
  phase,
  showLockPhase,
  idleLabel,
  adding,
}: {
  feedbackActive: boolean;
  phase: AtcPhase;
  showLockPhase: boolean;
  idleLabel: string;
  adding: string;
}): string {
  // The success layer owns "added"; the hidden idle layer must not resize the stack.
  if (atcCheckVisible({ feedbackActive, phase })) return idleLabel;
  if (showLockPhase) return adding;
  return idleLabel;
}
