import type { ProductSize } from "@/lib/v4/products";

/**
 * PDP size taps may land before `useAtcPhase` mounts (data-atc-ready=false).
 * Queue exactly one size and apply it when ATC becomes ready.
 */
export function takePendingPdpSizeWhenReady({
  atcReady,
  pending,
}: {
  atcReady: boolean;
  pending: ProductSize | null;
}): { apply: ProductSize | null; nextPending: ProductSize | null } {
  if (!atcReady || pending === null) {
    return { apply: null, nextPending: pending };
  }
  return { apply: pending, nextPending: null };
}

export function enqueuePdpSizeTap({
  atcReady,
  pending,
  size,
}: {
  atcReady: boolean;
  pending: ProductSize | null;
  size: ProductSize;
}): { queued: boolean; nextPending: ProductSize | null } {
  if (atcReady) {
    return { queued: false, nextPending: pending };
  }
  return { queued: true, nextPending: size };
}