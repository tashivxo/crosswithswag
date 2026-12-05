"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  createAtcPhaseController,
  type AtcPhase,
  type AtcPhaseController,
} from "@/lib/v4/cart/atc-phase-controller";
import {
  leasePersistedAtcPhase,
  maybeDisposePersistedIdle,
  releasePersistedAtcPhase,
  type PersistedAtcLease,
} from "@/lib/v4/cart/atc-phase-persist";
import { atcReadyDelayMsFromLocation } from "@/lib/v4/cart/atc-ready-delay";

export type AtcPhaseIdentity = {
  productKey: string;
  size: string | null;
};

export type UseAtcPhase = {
  phase: AtcPhase;
  isLocked: boolean;
  /** Controller wired after first layout effect — avoid silent no-ops before this. */
  ready: boolean;
  /** True only while adding/added and the current choice is the accepted snapshot. */
  feedbackActive: boolean;
  activate: () => boolean;
  flashNeedSize: () => void;
};

function sameIdentity(
  current: AtcPhaseIdentity,
  accepted: { productKey: string; size: string } | null,
): boolean {
  return (
    accepted !== null &&
    current.productKey === accepted.productKey &&
    current.size === accepted.size
  );
}

/**
 * React adapter around `createAtcPhaseController`.
 * Strict Mode cleanup disposes the instance; the replay must create a new one.
 * `onAdd` and identity are stored after layout so click-time product/size is current.
 * Feedback labels bind to the snapshot taken on accepted add only.
 */
export type UseAtcPhaseOptions = {
  /** PDP: one controller per shirt survives colourway remounts / strict-mode replay. */
  persistKey?: string | null;
};

export function useAtcPhase(
  onAdd: () => void,
  identity: AtcPhaseIdentity,
  options?: UseAtcPhaseOptions,
): UseAtcPhase {
  const persistKey = options?.persistKey ?? null;
  const onAddRef = useRef(onAdd);
  const identityRef = useRef(identity);
  const controllerRef = useRef<AtcPhaseController | null>(null);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<AtcPhase>("idle");
  const [accepted, setAccepted] = useState<{
    productKey: string;
    size: string;
  } | null>(null);

  useLayoutEffect(() => {
    onAddRef.current = onAdd;
    identityRef.current = identity;
  });

  useLayoutEffect(() => {
    let lease: PersistedAtcLease | null = null;
    let disposable: AtcPhaseController | null = null;

  const wireOnAdd = () => {
      const current = identityRef.current;
      if (current.size) {
        const snap = { productKey: current.productKey, size: current.size };
        setAccepted(snap);
        lease?.setAccepted(snap);
      }
      onAddRef.current();
    };

    const controller = (() => {
      if (persistKey) {
        lease = leasePersistedAtcPhase(persistKey, wireOnAdd);
        return lease.controller;
      }
      disposable = createAtcPhaseController({ onAdd: wireOnAdd });
      return disposable;
    })();

    controllerRef.current = controller;
    setPhase(controller.phase);
    if (lease?.accepted) {
      setAccepted(lease.accepted);
    }
    const delayMs = atcReadyDelayMsFromLocation();
    let readyTimer: ReturnType<typeof setTimeout> | undefined;
    const publishReady = () => {
      // Phase controller exists only after this layout effect; surface that to ATC chrome.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- data-atc-ready must update after mount
      setReady(true);
    };
    if (delayMs > 0) {
      readyTimer = setTimeout(publishReady, delayMs);
    } else {
      publishReady();
    }
    const unsubscribe = controller.subscribe((next) => {
      setPhase(next);
      if (next === "idle") {
        setAccepted(null);
        lease?.setAccepted(null);
        if (persistKey) maybeDisposePersistedIdle(persistKey);
      }
    });
    return () => {
      if (readyTimer !== undefined) clearTimeout(readyTimer);
      setReady(false);
      unsubscribe();
      if (lease) {
        releasePersistedAtcPhase(lease);
      } else if (disposable) {
        disposable.dispose();
      }
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [persistKey]);

  const activate = useCallback(() => controllerRef.current?.activate() ?? false, []);
  const flashNeedSize = useCallback(() => {
    controllerRef.current?.flashNeedSize();
  }, []);

  const isLocked = phase === "adding" || phase === "added";

  return {
    phase,
    isLocked,
    ready,
    feedbackActive: isLocked && sameIdentity(identity, accepted),
    activate,
    flashNeedSize,
  };
}
