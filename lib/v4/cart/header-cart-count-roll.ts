export type HeaderCartCountCause =
  | "add-line"
  | "set-quantity"
  | "remove-line"
  | "initial";

/**
 * Single seam: whether the header badge may animate a digit roll.
 * Canonical count / aria-label stay with the provider; this only
 * accepts an explicit addLine cause, never qty edits or first paint.
 */
export function shouldRollHeaderCartCount(
  cause: HeaderCartCountCause,
): boolean {
  return cause === "add-line";
}

export type HeaderCartRollSnapshot = {
  from: number;
  to: number;
};

/**
 * Outgoing digit for a new header roll. While a roll is still running, the next
 * addLine should animate from the in-flight target (e.g. 1→2), not settledCount
 * (still 0), so the CSS adding-beat delay restarts on the correct pair.
 */
export function headerCartRollFrom({
  settledCount,
  count,
  activeRoll,
}: {
  settledCount: number;
  count: number;
  activeRoll: HeaderCartRollSnapshot | null;
}): number {
  if (activeRoll && activeRoll.to < count) {
    return activeRoll.to;
  }
  return settledCount;
}
