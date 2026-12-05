import type { ProductSize } from "@/lib/v4/products";

let queuedPdpSize: ProductSize | null = null;

/** Survives Strict Mode remount while the PDP chapter hydrates. */
export function stashQueuedPdpSize(size: ProductSize | null): void {
  queuedPdpSize = size;
  if (typeof window !== "undefined") {
    (window as Window & { __swagQueuedPdpSize?: string | null }).__swagQueuedPdpSize =
      size;
  }
}

export function peekQueuedPdpSize(): ProductSize | null {
  return queuedPdpSize;
}

export function takeQueuedPdpSize(): ProductSize | null {
  const next = queuedPdpSize;
  queuedPdpSize = null;
  return next;
}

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
  stashQueuedPdpSize(size);
  return { queued: true, nextPending: size };
}