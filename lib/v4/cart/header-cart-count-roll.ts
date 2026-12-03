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
