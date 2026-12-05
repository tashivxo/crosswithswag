import type { HeaderCartRollSnapshot } from "@/lib/v4/cart/header-cart-count-roll";

export type HeaderCartRollUi = {
  revision: number;
  from: number;
  to: number;
  delayMs: number;
};

/**
 * DOM for the badge digit(s). When reduced motion is on, never expose roll layers
 * (outgoing/incoming nodes) — only the final count.
 */
export function headerCartCountDom({
  reduceMotion,
  count,
  settledCount,
  roll,
}: {
  reduceMotion: boolean;
  count: number;
  settledCount: number;
  roll: HeaderCartRollUi | null;
}): { roll: HeaderCartRollUi | null; settledDigit: number } {
  if (reduceMotion) {
    return { roll: null, settledDigit: count };
  }
  if (roll) {
    return { roll, settledDigit: settledCount };
  }
  return { roll: null, settledDigit: settledCount };
}

export function headerCartRollShouldClearOnReduce({
  reduceMotion,
  roll,
}: {
  reduceMotion: boolean;
  roll: HeaderCartRollSnapshot | null;
}): boolean {
  return reduceMotion && roll !== null;
}