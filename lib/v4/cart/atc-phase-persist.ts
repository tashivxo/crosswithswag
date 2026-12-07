import {
  createAtcPhaseController,
  type AtcPhaseController,
} from "@/lib/v4/cart/atc-phase-controller";

type AcceptedSnapshot = { productKey: string; size: string };

type PersistedAtc = {
  controller: AtcPhaseController;
  refCount: number;
  accepted: AcceptedSnapshot | null;
  releaseWhenIdle: boolean;
  onAddRef: { current: () => void };
};

const persisted = new Map<string, PersistedAtc>();

export type PersistedAtcLease = {
  key: string;
  controller: AtcPhaseController;
  accepted: AcceptedSnapshot | null;
  setAccepted: (next: AcceptedSnapshot | null) => void;
};

export function leasePersistedAtcPhase(
  key: string,
  onAdd: () => void,
): PersistedAtcLease {
  let entry = persisted.get(key);
  if (!entry) {
    const onAddRef = { current: onAdd };
    const controller = createAtcPhaseController({
      onAdd: () => onAddRef.current(),
    });
    entry = {
      controller,
      refCount: 0,
      accepted: null,
      releaseWhenIdle: false,
      onAddRef,
    };
    persisted.set(key, entry);
  }
  entry.onAddRef.current = onAdd;
  entry.refCount += 1;
  entry.releaseWhenIdle = false;

  const lease: PersistedAtcLease = {
    key,
    controller: entry.controller,
    accepted: entry.accepted,
    setAccepted(next) {
      entry!.accepted = next;
      lease.accepted = next;
    },
  };
  return lease;
}

export function releasePersistedAtcPhase(lease: PersistedAtcLease): void {
  const entry = persisted.get(lease.key);
  if (!entry) return;
  entry.refCount = Math.max(0, entry.refCount - 1);
  if (entry.refCount > 0) return;
  if (entry.controller.isLocked) {
    entry.releaseWhenIdle = true;
    return;
  }
  entry.controller.dispose();
  persisted.delete(lease.key);
}

/** Called from phase listeners when the presentation returns to idle. */
export function maybeDisposePersistedIdle(key: string): void {
  const entry = persisted.get(key);
  if (!entry || !entry.releaseWhenIdle || entry.refCount > 0) return;
  if (entry.controller.isLocked) return;
  entry.controller.dispose();
  persisted.delete(key);
}

export function clearPersistedAtcPhasesForTests(): void {
  for (const [, entry] of persisted) {
    entry.controller.dispose();
  }
  persisted.clear();
}