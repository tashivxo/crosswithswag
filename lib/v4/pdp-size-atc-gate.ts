/** In-stock sizes are not tappable until the ATC phase controller is wired. */
export function pdpSizeAtcGated(
  atcReady: boolean,
  selectable: boolean,
  soldOut: boolean,
): boolean {
  return !atcReady && selectable && !soldOut;
}